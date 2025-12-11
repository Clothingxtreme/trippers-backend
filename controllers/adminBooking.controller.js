// controllers/adminBooking.controller.js
const Booking = require("../models/booking.model");
const Event = require("../models/event.model");
const ExternalEvent = require("../models/externalEvent.model");
const Wallet = require("../models/wallet.model");
const Transaction = require("../models/transaction.model");

/**
 * GET /api/admin/bookings/events
 * Query: page?, limit?, userId?, eventId?, status?, from?, to?
 */
exports.getEventBookingsAdmin = async (req, res) => {
  try {
    const page = parseInt(req.query.page || "1", 10);
    const limit = parseInt(req.query.limit || "20", 10);
    const skip = (page - 1) * limit;

    const { userId, eventId, status, from, to } = req.query;
    const filter = {};

    if (userId) filter.user = userId;
    if (eventId) filter.event = eventId;
    if (status) filter.status = status;

    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    const [total, bookings] = await Promise.all([
      Booking.countDocuments(filter),
      Booking.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    // Enrich with event details (internal + external)
    const eventIds = bookings.map((b) => b.event).filter(Boolean);

    const [internalEvents, externalEvents] = await Promise.all([
      Event.find({ _id: { $in: eventIds } }).lean(),
      ExternalEvent.find({ _id: { $in: eventIds } }).lean(),
    ]);

    const internalMap = new Map(internalEvents.map((e) => [String(e._id), e]));
    const externalMap = new Map(externalEvents.map((e) => [String(e._id), e]));

    const enriched = bookings.map((b) => {
      const key = String(b.event);
      const eventDetails = internalMap.get(key) || externalMap.get(key) || null;

      return {
        ...b,
        eventDetails,
      };
    });

    return res.json({
      success: true,
      total,
      page,
      limit,
      results: enriched.length,
      bookings: enriched,
    });
  } catch (error) {
    console.error("❌ getEventBookingsAdmin error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch event bookings",
      error: error.message,
    });
  }
};

/**
 * PATCH /api/admin/bookings/events/:id/cancel
 * - Admin cancellation with refund
 * - Same logic as user cancel but no ownership restriction
 */
exports.cancelEventBookingAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    const booking = await Booking.findById(id);
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    if (booking.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This booking is already cancelled",
      });
    }

    const userId = booking.user;
    let wallet = null;

    // Refund amountPaid to user's wallet (if > 0) – only for normal user bookings
    if (userId) {
      wallet = await Wallet.findOne({ user: userId });
      if (!wallet) {
        wallet = await Wallet.create({ user: userId, balance: 0 });
      }

      if (booking.amountPaid > 0) {
        wallet.balance += booking.amountPaid;
        await wallet.save();

        await Transaction.create({
          user: userId,
          type: "refund",
          amount: booking.amountPaid,
          status: "completed",
        });
      }
    }

    // Restore seatsAvailable for INTERNAL events (if exists)
    const internalEvent = await Event.findById(booking.event);
    if (internalEvent && typeof internalEvent.seatsAvailable === "number") {
      internalEvent.seatsAvailable += booking.seats || 1;
      await internalEvent.save();
    }

    booking.status = "cancelled";
    await booking.save();

    return res.json({
      success: true,
      message: "Booking cancelled and refunded successfully by admin",
      booking,
      newBalance: wallet ? wallet.balance : undefined,
    });
  } catch (error) {
    console.error("❌ cancelEventBookingAdmin error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to cancel booking",
      error: error.message,
    });
  }
};
