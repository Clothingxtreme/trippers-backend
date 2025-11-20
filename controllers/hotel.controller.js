// controllers/hotel.controller.js
const { amadeusGet, amadeusPost, resetAmadeusToken } = require("../utils/amadeus");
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
 * Body: { hotelOffer, guests }
 */
exports.bookHotel = async (req, res) => {
  try {
    const { guest, guests } = req.body;

    // 💡 Try multiple places to find the offerId
    let offerId =
      req.body.offerId ||
      req.body.hotelOfferId ||
      req.body.data?.offerId ||
      req.body.data?.roomAssociations?.[0]?.hotelOfferId;

    if (!offerId) {
      return res.status(400).json({
        success: false,
        message: "offerId is required",
      });
    }

    // Normalise guest(s)
    let guestArray = [];

    if (Array.isArray(guests) && guests.length > 0) {
      guestArray = guests;
    } else if (guest && typeof guest === "object") {
      guestArray = [guest];
    } else {
      // fallback (shouldn't normally happen in real flow)
      guestArray = [
        {
          title: "MR",
          firstName: "John",
          lastName: "Doe",
          phone: "+2348012345678",
          email: "test@example.com",
        },
      ];
    }

    const normalizedGuests = guestArray.map((g, idx) => ({
      tid: idx + 1,
      title: g.title || g.name?.title || "MR",
      firstName: g.firstName || g.name?.firstName || "John",
      lastName: g.lastName || g.name?.lastName || "Doe",
      phone: g.phone || g.contact?.phone || "+2348012345678",
      email: g.email || g.contact?.email || "test@example.com",
    }));

    const primaryGuest = normalizedGuests[0];

    // ✅ Correct v2 Hotel Orders payload — data MUST be an OBJECT, not ARRAY
    const payload = {
      data: {
        type: "hotel-order",
        guests: normalizedGuests,
        travelAgent: {
          contact: {
            email: primaryGuest.email,
          },
        },
        roomAssociations: [
          {
            guestReferences: normalizedGuests.map((g) => ({
              guestReference: String(g.tid),
            })),
            hotelOfferId: offerId,
          },
        ],
        payment: {
          method: "CREDIT_CARD",
          paymentCard: {
            paymentCardInfo: {
              vendorCode: "VI",
              cardNumber: "4111111111111111", // test card
              expiryDate: "2026-12",
              holderName:
                (
                  (primaryGuest.firstName || "") +
                  " " +
                  (primaryGuest.lastName || "")
                )
                  .trim()
                  .toUpperCase() || "TRIPPERS GUEST",
            },
          },
        },
      },
    };

    console.log(
      "📨 Amadeus hotel booking payload:",
      JSON.stringify(payload, null, 2)
    );

    let amadeusResponse;

    // 🔁 Handle 401 once by resetting token
    try {
      amadeusResponse = await amadeusPost(
        "/v2/booking/hotel-orders",
        payload
      );
    } catch (err) {
      const status =
        err?.response?.data?.errors?.[0]?.status ||
        err?.errors?.[0]?.status ||
        err?.status;

      if (status === 401) {
        console.log(
          "🔁 Amadeus returned 401 for hotel booking, resetting token and retrying..."
        );
        resetAmadeusToken();
        amadeusResponse = await amadeusPost(
          "/v2/booking/hotel-orders",
          payload
        );
      } else {
        console.error("❌ Amadeus POST error:", err.response?.data || err);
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

    // v2 response shape: data.hotelBookings[0].hotelOffer.price.total, etc.
    const primaryBooking = orderData.hotelBookings?.[0] || {};
    const hotel = primaryBooking.hotel || {};
    const hotelOffer = primaryBooking.hotelOffer || {};
    const price = hotelOffer.price || {};

    const totalAmount = parseFloat(
      price.total || price.sellingTotal || "0"
    );

    const hotelBooking = await HotelBooking.create({
      user: req.user._id,
      amadeusOrderId: orderData.id,
      hotelId: hotel.hotelId || null,
      cityCode: hotel.address?.cityName || null,
      checkInDate: hotelOffer.checkInDate || null,
      checkOutDate: hotelOffer.checkOutDate || null,
      totalAmount,
      currency: price.currency || "EUR",
      status: (primaryBooking.bookingStatus || "CONFIRMED").toLowerCase(),
      rawOffer: orderData,
    });

    return res.json({
      success: true,
      message: "Hotel booked successfully",
      booking: hotelBooking,
      amadeusOrder: amadeusResponse,
    });
  } catch (error) {
    console.error("❌ bookHotel error:", error?.response?.data || error);

    const providerErrors =
      error?.response?.data?.errors || error?.errors || null;

    if (providerErrors) {
      const first = providerErrors[0];
      return res.status(first?.status || 500).json({
        success: false,
        message: first?.detail || "Failed to book hotel",
        error: providerErrors,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to book hotel",
      error: error.message || error,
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
