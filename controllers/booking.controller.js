// controllers/booking.controller.js
const Booking = require("../models/booking.model");
const Event = require("../models/event.model");
const ExternalEvent = require("../models/externalEvent.model");
const Wallet = require("../models/wallet.model");
const Transaction = require("../models/transaction.model");
const User = require("../models/user.model");
const { sendEventBookingEmail } = require("../services/notification.service");

// Create a new booking for an internal or external event
exports.createBooking = async (req, res) => {
  try {
    const { eventId, numberOfSeats } = req.body;
    const userId = req.user.id;

    // 1. Validate input
    if (
      !eventId ||
      !numberOfSeats ||
      isNaN(numberOfSeats) ||
      Number(numberOfSeats) < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Event ID and a valid numberOfSeats are required",
      });
    }

    const seats = parseInt(numberOfSeats, 10);

    // 2. Get event (internal first, then external)
    let event = await Event.findById(eventId);
    let isExternal = false;

    if (!event) {
      event = await ExternalEvent.findById(eventId);
      isExternal = true;
    }

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    // 3. Check status + basic capacity
    if (!isExternal) {
      // Internal event
      if (event.status !== "active") {
        return res.status(403).json({
          success: false,
          message: "Event is not open for booking",
        });
      }

      if (typeof event.seatsAvailable === "number") {
        if (event.seatsAvailable < seats) {
          return res.status(400).json({
            success: false,
            message: "Not enough seats available for this event",
          });
        }
      }
    } else {
      // External event
      if (event.status !== "approved") {
        return res.status(403).json({
          success: false,
          message: "External event is not approved for booking",
        });
      }

      if (typeof event.maxCapacity === "number" && event.maxCapacity > 0) {
        if (seats > event.maxCapacity) {
          return res.status(400).json({
            success: false,
            message:
              "Requested seats exceed maximum capacity for this external event",
          });
        }
      }
    }

    // 4. Calculate amount
    let ticketPrice = 0;

    if (!isExternal) {
      ticketPrice = event.price || 0;
    } else {
      if (event.eventType === "paid") {
        ticketPrice = event.ticketPrice || 0;
      } else {
        ticketPrice = 0;
      }
    }

    const totalAmount = ticketPrice * seats;

    // 5. Wallet handling (only if amount > 0)
    let wallet = await Wallet.findOne({ user: userId });
    if (!wallet) {
      wallet = await Wallet.create({ user: userId, balance: 0 });
    }

    if (totalAmount > 0) {
      if (wallet.balance < totalAmount) {
        return res.status(400).json({
          success: false,
          message: "Insufficient wallet balance for this booking",
        });
      }

      wallet.balance -= totalAmount;
      await wallet.save();
    }

    // 6. Create transaction record (if amount > 0)
    let transaction = null;
    if (totalAmount > 0) {
      transaction = await Transaction.create({
        user: userId,
        type: "booking",
        amount: totalAmount,
        status: "completed",
      });
    }

    // 7. Create booking record
    const booking = await Booking.create({
      user: userId,
      event: event._id,
      seats,
      amountPaid: totalAmount,
      status: "confirmed",
    });

    // 8. Reduce internal event seatsAvailable (if used)
    if (!isExternal && typeof event.seatsAvailable === "number") {
      event.seatsAvailable -= seats;
      if (event.seatsAvailable < 0) event.seatsAvailable = 0;
      await event.save();
    }

    // 9. Send email (non-blocking)
    try {
      const user = await User.findById(userId).select("fullName email");
      if (user) {
        await sendEventBookingEmail({
          user,
          event,
          booking,
          amount: totalAmount,
        });
      }
    } catch (emailErr) {
      console.error(
        "⚠️ Failed to send event booking email:",
        emailErr.message
      );
    }

    return res.status(201).json({
      success: true,
      message: "Booking created successfully",
      booking,
      transaction,
      newBalance: wallet.balance,
    });
  } catch (err) {
    console.error("createBooking error:", err);
    return res.status(500).json({
      success: false,
      message: "Server error while creating booking",
      error: err.message,
    });
  }
};

// Public guest booking endpoint (no authentication / wallet required)
exports.createGuestBooking = async (req, res) => {
  try {
    const { eventId, numberOfSeats, customerName, customerEmail } = req.body;

    // 1. Validate input
    if (
      !eventId ||
      !numberOfSeats ||
      isNaN(numberOfSeats) ||
      Number(numberOfSeats) < 1 ||
      !customerName ||
      !customerEmail
    ) {
      return res.status(400).json({
        success: false,
        message:
          "eventId, numberOfSeats, customerName and customerEmail are required",
      });
    }

    const seats = parseInt(numberOfSeats, 10);

    // 2. Get event (internal first, then external)
    let event = await Event.findById(eventId);
    let isExternal = false;

    if (!event) {
      event = await ExternalEvent.findById(eventId);
      isExternal = true;
    }

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    // 3. Check status + capacity rules
    if (!isExternal) {
      // Internal event
      if (event.status !== "active") {
        return res.status(403).json({
          success: false,
          message: "Event is not open for booking",
        });
      }

      if (typeof event.seatsAvailable === "number") {
        if (event.seatsAvailable < seats) {
          return res.status(400).json({
            success: false,
            message: "Not enough seats available for this event",
          });
        }
      }
    } else {
      // External event
      if (event.status !== "approved") {
        return res.status(403).json({
          success: false,
          message: "External event is not approved for booking",
        });
      }

      if (typeof event.maxCapacity === "number" && event.maxCapacity > 0) {
        if (seats > event.maxCapacity) {
          return res.status(400).json({
            success: false,
            message:
              "Requested seats exceed maximum capacity for this external event",
          });
        }
      }
    }

    // 4. Calculate amount (same logic as authenticated booking)
    let ticketPrice = 0;

    if (!isExternal) {
      ticketPrice = event.price || 0;
    } else {
      if (event.eventType === "paid") {
        ticketPrice = event.ticketPrice || 0;
      } else {
        ticketPrice = 0;
      }
    }

    const totalAmount = ticketPrice * seats;

    // NOTE:
    // Guest bookings pay directly via Paystack on the frontend.
    // We do NOT touch wallets or create Transaction records here.

    // 5. Create booking record
    const booking = await Booking.create({
      // user is intentionally left undefined for guests
      customerName,
      customerEmail,
      event: event._id,
      seats,
      amountPaid: totalAmount,
      status: "confirmed",
    });

    // 6. Reduce internal event seatsAvailable (if used)
    if (!isExternal && typeof event.seatsAvailable === "number") {
      event.seatsAvailable -= seats;
      if (event.seatsAvailable < 0) event.seatsAvailable = 0;
      await event.save();
    }

    // 7. Send confirmation email to guest (non-blocking)
    try {
      await sendEventBookingEmail({
        user: { fullName: customerName, email: customerEmail },
        event,
        booking,
        amount: totalAmount,
      });
    } catch (emailErr) {
      console.error(
        "⚠️ Failed to send guest event booking email:",
        emailErr.message
      );
    }

    return res.status(201).json({
      success: true,
      message: "Guest booking created successfully",
      booking,
      totalAmount,
    });
  } catch (err) {
    console.error("createGuestBooking error:", err);
    return res.status(500).json({
      success: false,
      message: "Server error while creating guest booking",
      error: err.message,
    });
  }
};

// Get bookings for the currently authenticated user
exports.getUserBookings = async (req, res) => {
  try {
    const userId = req.user.id;
    const page = parseInt(req.query.page || "1", 10);
    const limit = parseInt(req.query.limit || "10", 10);
    const skip = (page - 1) * limit;

    const [total, bookings] = await Promise.all([
      Booking.countDocuments({ user: userId }),
      Booking.find({ user: userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    // Collect event IDs to resolve from Event + ExternalEvent
    const eventIds = bookings.map((b) => b.event).filter(Boolean);

    const [internalEvents, externalEvents] = await Promise.all([
      Event.find({ _id: { $in: eventIds } }).lean(),
      ExternalEvent.find({ _id: { $in: eventIds } }).lean(),
    ]);

    const internalMap = new Map(
      internalEvents.map((e) => [String(e._id), e])
    );
    const externalMap = new Map(
      externalEvents.map((e) => [String(e._id), e])
    );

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
  } catch (err) {
    console.error("getUserBookings error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch user bookings",
      error: err.message,
    });
  }
};

exports.cancelBooking = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const booking = await Booking.findById(id);
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    if (String(booking.user) !== String(userId)) {
      return res.status(403).json({
        success: false,
        message: "You can only cancel your own bookings",
      });
    }

    if (booking.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This booking is already cancelled",
      });
    }

    // Refund amountPaid to user's wallet (if > 0)
    let wallet = await Wallet.findOne({ user: userId });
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

    // Restore seatsAvailable for INTERNAL events (if event exists as internal)
    const internalEvent = await Event.findById(booking.event);
    if (internalEvent && typeof internalEvent.seatsAvailable === "number") {
      internalEvent.seatsAvailable += booking.seats || 1;
      await internalEvent.save();
    }

    booking.status = "cancelled";
    await booking.save();

    return res.json({
      success: true,
      message: "Booking cancelled and refunded successfully",
      booking,
      newBalance: wallet.balance,
    });
  } catch (error) {
    console.error("cancelBooking error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to cancel booking",
      error: error.message,
    });
  }
};
