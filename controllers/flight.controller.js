// controllers/flight.controller.js
const { amadeusGet, amadeusPost } = require("../config/amadeus");
const Wallet = require("../models/wallet.model");
const Transaction = require("../models/transaction.model");
const FlightBooking = require("../models/flightBooking.model");
const User = require("../models/user.model");
const {
  sendFlightBookingEmail,
} = require("../services/notification.service");

function createRefCode(prefix = "TXN") {
  return `${prefix}${Date.now()}${Math.floor(Math.random() * 1000)}`;
}

/**
 * GET /api/flights/search
 * Query: originLocationCode, destinationLocationCode, departureDate (YYYY-MM-DD),
 *        returnDate?, adults=1, travelClass?, nonStop?
 */
exports.searchFlights = async (req, res) => {
  try {
    const {
      originLocationCode,
      destinationLocationCode,
      departureDate,
      returnDate,
      adults = 1,
      travelClass,
      nonStop,
      currencyCode,
      max = 20,
    } = req.query;

    if (!originLocationCode || !destinationLocationCode || !departureDate) {
      return res.status(400).json({
        success: false,
        message:
          "originLocationCode, destinationLocationCode and departureDate are required",
      });
    }

    const params = {
      originLocationCode,
      destinationLocationCode,
      departureDate,
      adults,
      max,
    };

    if (returnDate) params.returnDate = returnDate;
    if (travelClass) params.travelClass = travelClass;
    if (typeof nonStop !== "undefined") params.nonStop = nonStop;
    if (currencyCode) params.currencyCode = currencyCode;

    const data = await amadeusGet("/v2/shopping/flight-offers", params);

    return res.json({
      success: true,
      message: "Flights fetched successfully",
      data,
    });
  } catch (error) {
    console.error("❌ searchFlights error:", error.response?.data || error);
    return res.status(500).json({
      success: false,
      message: "Failed to search flights",
      error: error.response?.data || error.message,
    });
  }
};

/**
 * POST /api/flights/book
 * Body: { flightOffer, travelers }
 */
exports.bookFlight = async (req, res) => {
  try {
    const user = req.user;
    const { flightOffer, travelers } = req.body;

    if (!flightOffer || !flightOffer.price || !flightOffer.price.total) {
      return res.status(400).json({
        success: false,
        message: "flightOffer with price.total is required",
      });
    }

    if (!Array.isArray(travelers) || travelers.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one traveler is required",
      });
    }

    const totalAmount = parseFloat(flightOffer.price.total);
    const currency = flightOffer.price.currency || "USD";

    if (Number.isNaN(totalAmount) || totalAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid flight price from Amadeus",
      });
    }

    // Get or create wallet
    let wallet = await Wallet.findOne({ user: user._id });
    if (!wallet) {
      wallet = await Wallet.create({ user: user._id, balance: 0 });
    }

    if (wallet.balance < totalAmount) {
      return res.status(400).json({
        success: false,
        message: "Insufficient wallet balance for this flight booking",
      });
    }

    // Deduct wallet first
    wallet.balance -= totalAmount;
    await wallet.save();

    // Create internal transaction
    let txn = await Transaction.create({
      user: user._id,
      type: "booking", // reuse your 'booking' type
      amount: totalAmount,
      status: "pending",
      refCode: createRefCode("FLB"),
    });

    // Prepare Amadeus booking payload
    const bookingPayload = {
      data: {
        type: "flight-order",
        flightOffers: [flightOffer],
        travelers,
      },
    };

    let amadeusOrder;

    try {
      amadeusOrder = await amadeusPost(
        "/v1/booking/flight-orders",
        bookingPayload
      );
    } catch (amadeusError) {
      console.error(
        "❌ Amadeus booking error:",
        amadeusError.response?.data || amadeusError
      );

      // Refund wallet
      wallet.balance += totalAmount;
      await wallet.save();

      txn.status = "failed";
      await txn.save();

      return res.status(502).json({
        success: false,
        message: "Failed to complete flight booking with Amadeus",
        error: amadeusError.response?.data || amadeusError.message,
      });
    }

    // Mark transaction completed
    txn.status = "completed";
    await txn.save();

    const orderData = amadeusOrder?.data || {};
    const associated = orderData.associatedRecords?.[0];

    // Extract basic route info (best-effort)
    let origin = "";
    let destination = "";
    let departureDate = "";
    let returnDate = "";

    try {
      const firstItin = flightOffer.itineraries?.[0];
      const lastItin = flightOffer.itineraries?.[1];

      if (firstItin && firstItin.segments && firstItin.segments.length > 0) {
        const firstSeg = firstItin.segments[0];
        origin = firstSeg.departure?.iataCode || "";
        departureDate = firstSeg.departure?.at?.split("T")[0] || "";
        const lastSeg =
          firstItin.segments[firstItin.segments.length - 1];
        destination = lastSeg.arrival?.iataCode || "";
      }

      if (lastItin && lastItin.segments && lastItin.segments.length > 0) {
        const returnSeg = lastItin.segments[0];
        returnDate = returnSeg.departure?.at?.split("T")[0] || "";
      }
    } catch (e) {
      console.warn("⚠️ Failed to parse origin/destination for flight booking");
    }

    const flightBooking = await FlightBooking.create({
      user: user._id,
      amadeusOrderId: orderData.id || null,
      pnr: associated?.reference || null,
      origin,
      destination,
      departureDate,
      returnDate,
      totalAmount,
      currency,
      status: "confirmed",
      rawOffer: flightOffer,
      rawOrder: orderData,
    });

    // 🔔 Fire-and-forget email (do not block response)
    try {
      const freshUser = await User.findById(user._id).select(
        "email fullName"
      );
      await sendFlightBookingEmail({
        user: freshUser || user,
        flightBooking,
      });
    } catch (err) {
      console.error("⚠️ Failed to trigger flight booking email:", err.message);
    }

    return res.status(201).json({
      success: true,
      message: "Flight booked successfully",
      booking: flightBooking,
      amadeusOrder,
    });
  } catch (error) {
    console.error("❌ bookFlight error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to book flight",
      error: error.message,
    });
  }
};

/**
 * GET /api/flights/my-bookings
 */
exports.getMyFlightBookings = async (req, res) => {
  try {
    const userId = req.user._id;

    const bookings = await FlightBooking.find({ user: userId }).sort({
      createdAt: -1,
    });

    return res.json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    console.error("❌ getMyFlightBookings error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch flight bookings",
      error: error.message,
    });
  }
};
