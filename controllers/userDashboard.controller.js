// controllers/userDashboard.controller.js
const Wallet = require("../models/wallet.model");
const Booking = require("../models/booking.model");
const FlightBooking = require("../models/flightBooking.model");
const HotelBooking = require("../models/hotelBooking.model");
const GuideBooking = require("../models/guideBooking.model");
const Transaction = require("../models/transaction.model");
const Event = require("../models/event.model");
const ExternalEvent = require("../models/externalEvent.model");

/**
 * GET /api/dashboard
 * Summary for current logged-in user
 */
exports.getUserDashboard = async (req, res) => {
  try {
    const userId = req.user._id;

    const [
      wallet,
      eventBookingsCount,
      flightBookingsCount,
      hotelBookingsCount,
      tourBookingsCount,
      recentTransactions,
      recentEventBookings,
      recentTravelBookings,
    ] = await Promise.all([
      Wallet.findOne({ user: userId }),
      Booking.countDocuments({ user: userId }),
      FlightBooking.countDocuments({ user: userId }),
      HotelBooking.countDocuments({ user: userId }),
      GuideBooking.countDocuments({ user: userId }),
      Transaction.find({ user: userId })
        .sort({ createdAt: -1 })
        .limit(10),
      Booking.find({ user: userId })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      (async () => {
        const [flights, hotels, tours] = await Promise.all([
          FlightBooking.find({ user: userId })
            .sort({ createdAt: -1 })
            .limit(3)
            .lean(),
          HotelBooking.find({ user: userId })
            .sort({ createdAt: -1 })
            .limit(3)
            .lean(),
          GuideBooking.find({ user: userId })
            .sort({ createdAt: -1 })
            .limit(3)
            .lean(),
        ]);
        return { flights, hotels, tours };
      })(),
    ]);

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
      wallet: {
        balance: wallet ? wallet.balance : 0,
      },
      counts: {
        eventBookings: eventBookingsCount,
        flightBookings: flightBookingsCount,
        hotelBookings: hotelBookingsCount,
        tourBookings: tourBookingsCount,
        totalBookings:
          eventBookingsCount +
          flightBookingsCount +
          hotelBookingsCount +
          tourBookingsCount,
      },
      recent: {
        transactions: recentTransactions,
        eventBookings: enrichedEventBookings,
        travelBookings: recentTravelBookings,
      },
    });
  } catch (error) {
    console.error("❌ getUserDashboard error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch user dashboard data",
      error: error.message,
    });
  }
};
