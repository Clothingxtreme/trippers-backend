// controllers/vendor.controller.js
const Event = require("../models/event.model");
const Booking = require("../models/booking.model");

/**
 * GET /api/vendor/dashboard
 * Vendor overview:
 * - Events stats (total / active / inactive)
 * - Bookings stats for vendor's events
 * - Total revenue from bookings
 * - Revenue last 30 days
 * - Recent bookings
 */
exports.getVendorDashboard = async (req, res) => {
  try {
    const vendorId = req.user._id;

    // 1. Get all events owned by this vendor
    const events = await Event.find({ host: vendorId }).select(
      "title location date status"
    );

    const eventIds = events.map((e) => e._id);

    // If vendor has no events yet, just return empty stats
    if (eventIds.length === 0) {
      return res.json({
        success: true,
        stats: {
          events: {
            total: 0,
            active: 0,
            inactive: 0,
          },
          bookings: {
            total: 0,
            confirmed: 0,
            cancelled: 0,
          },
          revenue: {
            total: 0,
            last30Days: 0,
          },
        },
        recentBookings: [],
      });
    }

    // Compute active/inactive counts from the events list
    const totalEvents = events.length;
    const activeEvents = events.filter((e) => e.status === "active").length;
    const inactiveEvents = events.filter((e) => e.status === "inactive").length;

    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(now.getDate() - 30);

    // 2. Bookings + revenue for only this vendor's events
    const [
      bookingStatusAgg,
      totalRevenueAgg,
      last30DaysRevenueAgg,
      recentBookings,
    ] = await Promise.all([
      // Bookings grouped by status
      Booking.aggregate([
        {
          $match: {
            event: { $in: eventIds },
          },
        },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ]),

      // Total revenue from confirmed bookings
      Booking.aggregate([
        {
          $match: {
            event: { $in: eventIds },
            status: "confirmed",
          },
        },
        {
          $group: {
            _id: null,
            totalAmount: { $sum: "$amountPaid" },
          },
        },
      ]),

      // Revenue in last 30 days
      Booking.aggregate([
        {
          $match: {
            event: { $in: eventIds },
            status: "confirmed",
            createdAt: { $gte: thirtyDaysAgo },
          },
        },
        {
          $group: {
            _id: null,
            totalAmount: { $sum: "$amountPaid" },
          },
        },
      ]),

      // Recent bookings list for vendor events
      Booking.find({ event: { $in: eventIds } })
        .populate("user", "fullName email")
        .populate("event", "title location date price")
        .sort({ createdAt: -1 })
        .limit(10),
    ]);

    const bookingsByStatus = {
      confirmed: 0,
      cancelled: 0,
    };

    bookingStatusAgg.forEach((row) => {
      if (row._id && typeof bookingsByStatus[row._id] !== "undefined") {
        bookingsByStatus[row._id] = row.count;
      }
    });

    const totalBookings =
      bookingsByStatus.confirmed + bookingsByStatus.cancelled;
    const totalRevenue =
      totalRevenueAgg && totalRevenueAgg.length > 0
        ? totalRevenueAgg[0].totalAmount
        : 0;

    const last30DaysRevenue =
      last30DaysRevenueAgg && last30DaysRevenueAgg.length > 0
        ? last30DaysRevenueAgg[0].totalAmount
        : 0;

    return res.json({
      success: true,
      stats: {
        events: {
          total: totalEvents,
          active: activeEvents,
          inactive: inactiveEvents,
        },
        bookings: {
          total: totalBookings,
          confirmed: bookingsByStatus.confirmed,
          cancelled: bookingsByStatus.cancelled,
        },
        revenue: {
          total: totalRevenue,
          last30Days: last30DaysRevenue,
        },
      },
      recentBookings,
    });
  } catch (error) {
    console.error("❌ getVendorDashboard error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch vendor dashboard data",
      error: error.message,
    });
  }
};

/**
 * GET /api/vendor/events
 * Optional query: status=active|inactive
 *
 * Returns vendor's events with per-event stats:
 * - confirmedBookings
 * - cancelledBookings
 * - totalRevenue
 */
exports.getVendorEvents = async (req, res) => {
  try {
    const vendorId = req.user._id;
    const { status } = req.query;

    const eventFilter = { host: vendorId };
    if (status && ["active", "inactive"].includes(status)) {
      eventFilter.status = status;
    }

    const events = await Event.find(eventFilter).select(
      "title location date status price seatsAvailable"
    );

    if (events.length === 0) {
      return res.json({
        success: true,
        events: [],
      });
    }

    const eventIds = events.map((e) => e._id);

    // Aggregate bookings per event
    const bookingAgg = await Booking.aggregate([
      {
        $match: {
          event: { $in: eventIds },
        },
      },
      {
        $group: {
          _id: { event: "$event", status: "$status" },
          count: { $sum: 1 },
          totalAmount: { $sum: "$amountPaid" },
        },
      },
    ]);

    // Build a lookup map: eventId -> { confirmed, cancelled, revenue }
    const statsMap = {};
    bookingAgg.forEach((row) => {
      const eventId = row._id.event.toString();
      const statusKey = row._id.status;
      if (!statsMap[eventId]) {
        statsMap[eventId] = {
          confirmed: 0,
          cancelled: 0,
          revenue: 0,
        };
      }

      if (statusKey === "confirmed") {
        statsMap[eventId].confirmed += row.count;
        statsMap[eventId].revenue += row.totalAmount || 0;
      } else if (statusKey === "cancelled") {
        statsMap[eventId].cancelled += row.count;
      }
    });

    const enrichedEvents = events.map((e) => {
      const key = e._id.toString();
      const stats = statsMap[key] || {
        confirmed: 0,
        cancelled: 0,
        revenue: 0,
      };

      return {
        _id: e._id,
        title: e.title,
        location: e.location,
        date: e.date,
        status: e.status,
        price: e.price,
        seatsAvailable: e.seatsAvailable,
        stats: {
          confirmedBookings: stats.confirmed,
          cancelledBookings: stats.cancelled,
          totalRevenue: stats.revenue,
        },
      };
    });

    return res.json({
      success: true,
      events: enrichedEvents,
    });
  } catch (error) {
    console.error("❌ getVendorEvents error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch vendor events",
      error: error.message,
    });
  }
};

/**
 * PATCH /api/vendor/events/:id/status
 * Body: { status: "active" | "inactive" }
 *
 * Allows vendor to publish/unpublish THEIR OWN event.
 */
exports.updateVendorEventStatus = async (req, res) => {
  try {
    const vendorId = req.user._id;
    const { id } = req.params;
    const { status } = req.body;

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status. Allowed values are 'active' or 'inactive'.",
      });
    }

    // Ensure the event belongs to this vendor
    const event = await Event.findOne({ _id: id, host: vendorId });

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found or you do not have permission to update it",
      });
    }

    event.status = status;
    await event.save();

    return res.json({
      success: true,
      message: `Event status updated to ${status}`,
      event,
    });
  } catch (error) {
    console.error("❌ updateVendorEventStatus error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update event status",
      error: error.message,
    });
  }
};

/**
 * GET /api/vendor/bookings
 * Query: status?, page?, limit?, eventId?
 *
 * Returns paginated bookings for events owned by this vendor.
 */
exports.getVendorBookings = async (req, res) => {
  try {
    const vendorId = req.user._id;

    // Find vendor's events
    const events = await Event.find({ host: vendorId }).select("_id");
    const eventIds = events.map((e) => e._id.toString());

    if (eventIds.length === 0) {
      return res.json({
        success: true,
        total: 0,
        page: 1,
        limit: 10,
        bookings: [],
      });
    }

    const { status, page = 1, limit = 10, eventId } = req.query;
    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 10;
    const skip = (pageNum - 1) * limitNum;

    const filter = {
      event: { $in: eventIds },
    };

    if (status && ["confirmed", "cancelled"].includes(status)) {
      filter.status = status;
    }

    // Optional: filter by specific eventId (but only if it belongs to this vendor)
    if (eventId) {
      const belongsToVendor = eventIds.includes(eventId);
      if (belongsToVendor) {
        filter.event = eventId;
      } else {
        // If vendor tries to query event that isn't theirs, return empty
        return res.json({
          success: true,
          total: 0,
          page: pageNum,
          limit: limitNum,
          bookings: [],
        });
      }
    }

    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .populate("user", "fullName email")
        .populate("event", "title location date price")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Booking.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      total,
      page: pageNum,
      limit: limitNum,
      bookings,
    });
  } catch (error) {
    console.error("❌ getVendorBookings error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch vendor bookings",
      error: error.message,
    });
  }
};
