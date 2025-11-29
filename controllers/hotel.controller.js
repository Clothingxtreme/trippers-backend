// controllers/hotel.controller.js
const { amadeusGet, amadeusPost, resetAmadeusToken } = require("../utils/amadeus");
const Wallet = require("../models/wallet.model");
const Transaction = require("../models/transaction.model");
const HotelBooking = require("../models/hotelBooking.model");
const User = require("../models/user.model");
const { sendHotelBookingEmail } = require("../services/notification.service");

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
      includeClosed,
      bestRateOnly,
      sort,
      pageLimit = 20,
    } = req.query;

    // 1. Required dates
    if (!checkInDate || !checkOutDate) {
      return res.status(400).json({
        success: false,
        message: "checkInDate and checkOutDate are required",
      });
    }

    // 2. Build base params for /v3/shopping/hotel-offers
    const params = {
      checkInDate,
      checkOutDate,
      adults: Number(adults),
      roomQuantity: Number(roomQuantity),
      pageLimit: Number(pageLimit),
    };

    // 3. Get hotelIds first (either by city or lat/long)
    let hotelRef;

    if (cityCode) {
      hotelRef = await amadeusGet(
        "/v1/reference-data/locations/hotels/by-city",
        { cityCode }
      );
    } else if (latitude && longitude) {
      hotelRef = await amadeusGet(
        "/v1/reference-data/locations/hotels/by-geocode",
        {
          latitude,
          longitude,
          radius: radius || 10,
          radiusUnit: radiusUnit || "KM",
        }
      );
    } else {
      return res.status(400).json({
        success: false,
        message: "Either cityCode or (latitude & longitude) is required",
      });
    }

    // hotelRef should look like { data: [ { hotelId, ... }, ... ] }
    const hotelsArray = Array.isArray(hotelRef?.data) ? hotelRef.data : [];

    if (!hotelsArray.length) {
      return res.status(404).json({
        success: false,
        message:
          "No hotels found for the selected location (Amadeus sandbox might not have data here).",
        meta: {
          cityCode: cityCode || null,
          latitude: latitude || null,
          longitude: longitude || null,
        },
        data: hotelRef, // so you can see what Amadeus actually returned
      });
    }

    const hotelIds = hotelsArray
      .map((h) => h.hotelId)
      .filter(Boolean)
      .slice(0, 50); // safety limit

    params.hotelIds = hotelIds.join(",");

    // 4. Optional filters
    if (currencyCode) params.currencyCode = currencyCode;
    if (paymentPolicy) params.paymentPolicy = paymentPolicy;
    if (typeof includeClosed !== "undefined")
      params.includeClosed = includeClosed === "true";
    if (typeof bestRateOnly !== "undefined")
      params.bestRateOnly = bestRateOnly === "true";
    if (sort) params.sort = sort;

    // 5. Fetch offers
    const offers = await amadeusGet("/v3/shopping/hotel-offers", params);

    // Amadeus normally returns { data: [...], meta: {...}, dictionaries: {...} }
    const offersArray = Array.isArray(offers?.data) ? offers.data : [];

    if (!offersArray.length) {
      return res.status(404).json({
        success: false,
        message:
          "No hotel offers found for these dates/filters. Try different dates or another city (sandbox is limited).",
        meta: {
          cityCode: cityCode || null,
          checkInDate,
          checkOutDate,
          hotelIds,
        },
        data: offers, // raw Amadeus response
      });
    }

    return res.json({
      success: true,
      message: "Hotels fetched successfully",
      meta: {
        cityCode: cityCode || null,
        checkInDate,
        checkOutDate,
        hotelIds,
      },
      data: offers, // keep full payload so frontend can pick what it likes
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

exports.getHotelOffers = async (req, res) => {
  try {
    const { hotelIds, checkInDate, checkOutDate, adults = 1 } = req.query;

    if (!hotelIds || !checkInDate || !checkOutDate) {
      return res.status(400).json({
        success: false,
        message: "hotelIds, checkInDate and checkOutDate are required",
      });
    }

    const params = {
      hotelIds,
      checkInDate,
      checkOutDate,
      adults,
      roomQuantity: 1,
      bestRateOnly: true,
    };

    const data = await amadeusGet("/v3/shopping/hotel-offers", params);

    return res.json({
      success: true,
      message: "Hotel offers fetched successfully",
      data,
    });
  } catch (error) {
    console.error("❌ getHotelOffers error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch hotel offers",
      error,
    });
  }
};

/**
 * GET /api/hotels/offer/:offerId
 * Confirm a single offer (fresh details)
 */
exports.getHotelOffer = async (req, res) => {
  try {
    const { offerId } = req.params;

    if (!offerId) {
      return res.status(400).json({
        success: false,
        message: "offerId is required",
      });
    }

    const data = await amadeusGet(`/v3/shopping/hotel-offers/${offerId}`);

    return res.json({
      success: true,
      message: "Hotel offer fetched successfully",
      data,
    });
  } catch (error) {
    console.error("❌ getHotelOffer error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch hotel offer",
      error,
    });
  }
};

/**
 * POST /api/hotels/book
 * Body: { offerId, guest }
 */
exports.bookHotel = async (req, res) => {
  try {
    const { offerId, guest, checkInDate, checkOutDate } = req.body;
    const userId = req.user._id;

    // 1. Basic validation
    if (!offerId) {
      return res.status(400).json({
        success: false,
        message: "offerId is required",
      });
    }

    if (!checkInDate || !checkOutDate) {
      return res.status(400).json({
        success: false,
        message: "checkInDate and checkOutDate are required",
      });
    }

    if (guest && typeof guest !== "object") {
      return res.status(400).json({
        success: false,
        message: "guest must be an object if provided",
      });
    }

    // 2. Normalize guest data (fallbacks for sandbox)
    const normalizedGuest = {
      title: guest?.title || "MR",
      firstName: guest?.firstName || "John",
      lastName: guest?.lastName || "Doe",
      phone: guest?.phone || "+2348012345678",
      email: guest?.email || "test@example.com",
    };

    // 3. Build Amadeus payload (v2 /booking/hotel-orders)
    const payload = {
      data: {
        type: "hotel-order",
        guests: [
          {
            tid: 1,
            title: normalizedGuest.title,
            firstName: normalizedGuest.firstName,
            lastName: normalizedGuest.lastName,
            phone: normalizedGuest.phone,
            email: normalizedGuest.email,
          },
        ],
        travelAgent: {
          contact: {
            email: normalizedGuest.email,
          },
        },
        roomAssociations: [
          {
            guestReferences: [{ guestReference: "1" }],
            hotelOfferId: offerId,
          },
        ],
        payment: {
          method: "CREDIT_CARD",
          paymentCard: {
            paymentCardInfo: {
              vendorCode: "VI",
              cardNumber: "4111111111111111", // Amadeus test card
              expiryDate: "2026-12",
              holderName: `${normalizedGuest.firstName} ${normalizedGuest.lastName}`.toUpperCase(),
            },
          },
        },
      },
    };

    console.log(
      "📨 Amadeus hotel booking payload:",
      JSON.stringify(payload, null, 2)
    );

    // 4. Call Amadeus (with 401 retry)
    let amadeusResponse;

    try {
      amadeusResponse = await amadeusPost("/v2/booking/hotel-orders", payload);
    } catch (err) {
      const first = Array.isArray(err?.errors) ? err.errors[0] : null;

      if (first?.status === 401) {
        console.log(
          "🔁 Amadeus returned 401 for hotel booking, resetting token and retrying..."
        );
        resetAmadeusToken();
        amadeusResponse = await amadeusPost(
          "/v2/booking/hotel-orders",
          payload
        );
      } else if (first?.code === 38189) {
        // Amadeus internal wahala
        return res.status(502).json({
          success: false,
          message:
            "We couldn't complete this hotel booking right now due to an issue with our provider. Please try another hotel or try again later.",
          providerError: err,
        });
      } else {
        throw err;
      }
    }

    if (!amadeusResponse || !amadeusResponse.data) {
      return res.status(500).json({
        success: false,
        message:
          "No booking data returned from Amadeus. Please try again later.",
      });
    }

    const orderData = amadeusResponse.data;
    const booking0 = orderData?.hotelBookings?.[0];
    const hotelOffer = booking0?.hotelOffer;

    // 5. Save booking to DB
    const hotelBooking = await HotelBooking.create({
      user: userId,
      amadeusOrderId: orderData.id,
      hotelOfferId: offerId,
      hotelId: booking0?.hotel?.hotelId || null,
      cityCode: booking0?.hotel?.cityCode || null,
      checkInDate: hotelOffer?.checkInDate || checkInDate,
      checkOutDate: hotelOffer?.checkOutDate || checkOutDate,
      totalAmount: parseFloat(hotelOffer?.price?.total || "0"),
      currency: hotelOffer?.price?.currency || "EUR",
      status: (booking0?.bookingStatus || "CONFIRMED").toLowerCase(),
      guestsCount: Array.isArray(orderData?.guests)
        ? orderData.guests.length
        : 1,
      rawOrder: orderData,
    });

    // 6. Send email (fire-and-forget)
    try {
      const user = await User.findById(userId).select("email fullName");
      if (user && user.email) {
        console.log(
          "🔔 Triggering hotel booking email for",
          user.email,
          "booking",
          hotelBooking._id
        );
        await sendHotelBookingEmail({ user, hotelBooking });
      } else {
        console.warn(
          "⚠️ Hotel booking email not sent: user or user.email missing"
        );
      }
    } catch (mailErr) {
      console.error("⚠️ Failed to send hotel booking email:", mailErr);
      // don't fail the request because of email
    }

    // 7. Response
    return res.status(201).json({
      success: true,
      message: "Hotel booked successfully",
      booking: hotelBooking,
      amadeusOrder: amadeusResponse,
    });
  } catch (error) {
    console.error("❌ bookHotel error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to book hotel",
      error: error.errors || error.message || error,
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
