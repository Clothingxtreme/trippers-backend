// controllers/adminDashboard.controller.js
const User = require("../models/user.model");
const Event = require("../models/event.model");
const ExternalEvent = require("../models/externalEvent.model");
const Booking = require("../models/booking.model");
const FlightBooking = require("../models/flightBooking.model");
const HotelBooking = require("../models/hotelBooking.model");
const GuideBooking = require("../models/guideBooking.model");
const Wallet = require("../models/wallet.model");
const Transaction = require("../models/transaction.model");

/**
 * GET /api/admin/dashboard
 * High-level admin stats and recent activity
 */
exports.getAdminDashboardStats = async (req, res) => {
  try {
    const [
      totalUsers,
      totalInternalEvents,
      totalExternalEvents,
      totalEventBookings,
      totalFlightBookings,
      totalHotelBookings,
      totalTourBookings,
      walletAgg,
      txnAgg,
      recentTransactions,
      recentEventBookings,
      recentTravelBookings,
    ] = await Promise.all([
      User.countDocuments({}),
      Event.countDocuments({}),
      ExternalEvent.countDocuments({}),
      Booking.countDocuments({}),
      FlightBooking.countDocuments({}),
      HotelBooking.countDocuments({}),
      GuideBooking.countDocuments({}),
      // Total wallet balance
      Wallet.aggregate([
        { $group: { _id: null, totalBalance: { $sum: "$balance" } } },
      ]),
      // Aggregate totals by type
      Transaction.aggregate([
        {
          $group: {
            _id: "$type",
            totalAmount: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
      ]),
      // Recent 10 transactions
      Transaction.find({})
        .populate("user", "fullName email")
        .sort({ createdAt: -1 })
        .limit(10),
      // Recent 10 event bookings (internal + external)
      Booking.find({})
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      // Recent 10 travel bookings (flights + hotels + tours)
      (async () => {
        const [flights, hotels, tours] = await Promise.all([
          FlightBooking.find({})
            .sort({ createdAt: -1 })
            .limit(5)
            .populate("user", "fullName email")
            .lean(),
          HotelBooking.find({})
            .sort({ createdAt: -1 })
            .limit(5)
            .populate("user", "fullName email")
            .lean(),
          GuideBooking.find({})
            .sort({ createdAt: -1 })
            .limit(5)
            .populate("user", "fullName email")
            .lean(),
        ]);
        return { flights, hotels, tours };
      })(),
    ]);

    const totalWalletBalance =
      walletAgg && walletAgg.length > 0 ? walletAgg[0].totalBalance : 0;

    const transactionSummary = {};
    txnAgg.forEach((row) => {
      transactionSummary[row._id] = {
        totalAmount: row.totalAmount,
        count: row.count,
      };
    });

    // Enrich recent event bookings with event details
    const eventIds = recentEventBookings.map((b) => b.event).filter(Boolean);
    const [internalEvents, externalEvents] = await Promise.all([
      Event.find({ _id: { $in: eventIds } }).lean(),
      ExternalEvent.find({ _id: { $in: eventIds } }).lean(),
    ]);

    const internalMap = new Map(internalEvents.map((e) => [String(e._id), e]));
    const externalMap = new Map(externalEvents.map((e) => [String(e._id), e]));

    const enrichedEventBookings = recentEventBookings.map((b) => {
      const key = String(b.event);
      const eventDetails = internalMap.get(key) || externalMap.get(key) || null;
      return {
        ...b,
        eventDetails,
      };
    });

    return res.json({
      success: true,
      stats: {
        users: {
          total: totalUsers,
        },
        events: {
          internal: totalInternalEvents,
          external: totalExternalEvents,
          total: totalInternalEvents + totalExternalEvents,
        },
        bookings: {
          events: totalEventBookings,
          flights: totalFlightBookings,
          hotels: totalHotelBookings,
          tours: totalTourBookings,
          total:
            totalEventBookings +
            totalFlightBookings +
            totalHotelBookings +
            totalTourBookings,
        },
        wallet: {
          totalBalance: totalWalletBalance,
        },
        transactions: transactionSummary,
      },
      recent: {
        transactions: recentTransactions,
        eventBookings: enrichedEventBookings,
        travelBookings: recentTravelBookings,
      },
    });
  } catch (error) {
    console.error("❌ getAdminDashboardStats error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch admin dashboard stats",
      error: error.message,
    });
  }
};
