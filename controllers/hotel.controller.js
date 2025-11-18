// controllers/hotel.controller.js
const { amadeusGet, amadeusPost } = require("../config/amadeus");
const Wallet = require("../models/wallet.model");
const Transaction = require("../models/transaction.model");
const HotelBooking = require("../models/hotelBooking.model");
const User = require("../models/user.model");
const {
  sendHotelBookingEmail,
} = require("../services/notification.service");

function createRefCode(prefix = "HTB") {
  return `${prefix}${Date.now()}${Math.floor(Math.random() * 1000)}`;
}

/**
 * GET /api/hotels/search
 */
exports.searchHotels = async (req, res) => {
  try {
    const {
      cityCode,
      latitude,
      longitude,
      checkInDate,
      checkOutDate,
      adults = 1,
      roomQuantity = 1,
      currencyCode,
      radius,
      radiusUnit,
      paymentPolicy,
      includeClosed = false,
      bestRateOnly,
      sort,
      pageLimit = 20,
    } = req.query;

    if (!checkInDate || !checkOutDate) {
      return res.status(400).json({
        success: false,
        message: "checkInDate and checkOutDate are required",
      });
    }

    const params = {
      checkInDate,
      checkOutDate,
      adults,
      roomQuantity,
      pageLimit,
    };

    if (cityCode) {
      params.cityCode = cityCode;
    } else if (latitude && longitude) {
      params.latitude = latitude;
      params.longitude = longitude;
      if (radius) params.radius = radius;
      if (radiusUnit) params.radiusUnit = radiusUnit;
    } else {
      return res.status(400).json({
        success: false,
        message: "Either cityCode or (latitude & longitude) is required",
      });
    }

    if (currencyCode) params.currencyCode = currencyCode;
    if (paymentPolicy) params.paymentPolicy = paymentPolicy;
    if (includeClosed) params.includeClosed = includeClosed;
    if (bestRateOnly) params.bestRateOnly = bestRateOnly;
    if (sort) params.sort = sort;

    const data = await amadeusGet("/v3/shopping/hotel-offers", params);

    return res.json({
      success: true,
      message: "Hotels fetched successfully",
      data,
    });
  } catch (error) {
    console.error("❌ searchHotels error:", error.response?.data || error);
    return res.status(500).json({
      success: false,
      message: "Failed to search hotels",
      error: error.response?.data || error.message,
    });
  }
};

/**
 * POST /api/hotels/book
 * Body: { hotelOffer, guests }
 */
exports.bookHotel = async (req, res) => {
  try {
    const user = req.user;
    const { hotelOffer, guests } = req.body;

    if (!hotelOffer || !hotelOffer.price || !hotelOffer.price.total) {
      return res.status(400).json({
        success: false,
        message: "hotelOffer with price.total is required",
      });
    }

    if (!Array.isArray(guests) || guests.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one guest is required",
      });
    }

    const totalAmount = parseFloat(hotelOffer.price.total);
    const currency = hotelOffer.price.currency || "USD";

    if (Number.isNaN(totalAmount) || totalAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid hotel price from Amadeus",
      });
    }

    // Ensure wallet exists
    let wallet = await Wallet.findOne({ user: user._id });
    if (!wallet) {
      wallet = await Wallet.create({ user: user._id, balance: 0 });
    }

    if (wallet.balance < totalAmount) {
      return res.status(400).json({
        success: false,
        message: "Insufficient wallet balance for this hotel booking",
      });
    }

    // Deduct wallet balance
    wallet.balance -= totalAmount;
    await wallet.save();

    // Internal transaction
    let txn = await Transaction.create({
      user: user._id,
      type: "booking",
      amount: totalAmount,
      status: "pending",
      refCode: createRefCode("HTB"),
    });

    const offerId = hotelOffer.id;
    if (!offerId) {
      wallet.balance += totalAmount;
      await wallet.save();
      txn.status = "failed";
      await txn.save();

      return res.status(400).json({
        success: false,
        message: "hotelOffer.id is required (offerId from Amadeus)",
      });
    }

    const bookingPayload = {
      data: {
        offerId,
        guests,
      },
    };

    let amadeusBooking;
    try {
      amadeusBooking = await amadeusPost(
        "/v1/booking/hotel-bookings",
        bookingPayload
      );
    } catch (amadeusError) {
      console.error(
        "❌ Amadeus hotel booking error:",
        amadeusError.response?.data || amadeusError
      );

      // Refund wallet
      wallet.balance += totalAmount;
      await wallet.save();

      txn.status = "failed";
      await txn.save();

      return res.status(502).json({
        success: false,
        message: "Failed to complete hotel booking with Amadeus",
        error: amadeusError.response?.data || amadeusError.message,
      });
    }

    txn.status = "completed";
    await txn.save();

    const bookingData = amadeusBooking?.data || {};
    const hotelName =
      hotelOffer.hotel?.name || hotelOffer.hotelName || "Unknown Hotel";
    const cityCode =
      hotelOffer.hotel?.cityCode || hotelOffer.cityCode || null;
    const hotelId =
      hotelOffer.hotel?.hotelId || hotelOffer.hotelId || offerId;

    const checkInDate =
      hotelOffer.checkInDate ||
      hotelOffer.stay?.checkInDate ||
      hotelOffer.checkIn ||
      null;
    const checkOutDate =
      hotelOffer.checkOutDate ||
      hotelOffer.stay?.checkOutDate ||
      hotelOffer.checkOut ||
      null;

    const hotelBooking = await HotelBooking.create({
      user: user._id,
      amadeusBookingId: bookingData.id || null,
      hotelName,
      hotelId,
      cityCode,
      checkInDate,
      checkOutDate,
      totalAmount,
      currency,
      status: "confirmed",
      guestsCount: guests.length,
      rawOffer: hotelOffer,
      rawBooking: bookingData,
    });

    // 🔔 Email (non-blocking)
    try {
      const freshUser = await User.findById(user._id).select(
        "email fullName"
      );
      await sendHotelBookingEmail({
        user: freshUser || user,
        hotelBooking,
      });
    } catch (err) {
      console.error("⚠️ Failed to trigger hotel booking email:", err.message);
    }

    return res.status(201).json({
      success: true,
      message: "Hotel booked successfully",
      booking: hotelBooking,
      amadeusBooking,
    });
  } catch (error) {
    console.error("❌ bookHotel error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to book hotel",
      error: error.message,
    });
  }
};

/**
 * GET /api/hotels/my-bookings
 */
exports.getMyHotelBookings = async (req, res) => {
  try {
    const userId = req.user._id;

    const bookings = await HotelBooking.find({ user: userId }).sort({
      createdAt: -1,
    });

    return res.json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    console.error("❌ getMyHotelBookings error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch hotel bookings",
      error: error.message,
    });
  }
};
