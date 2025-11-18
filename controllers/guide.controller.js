// controllers/guide.controller.js
const GuideProfile = require("../models/guideProfile.model");
const GuidePackage = require("../models/guidePackage.model");
const GuideBooking = require("../models/guideBooking.model");
const GuideReview = require("../models/guideReview.model");
const Wallet = require("../models/wallet.model");
const Transaction = require("../models/transaction.model");
const User = require("../models/user.model");
const {
  sendTourBookingEmail,
} = require("../services/notification.service");

function createRefCode(prefix = "TGB") {
  return `${prefix}${Date.now()}${Math.floor(Math.random() * 1000)}`;
}

/**
 * Helper: get current user's approved guide profile
 */
async function getApprovedGuideProfile(userId) {
  const profile = await GuideProfile.findOne({ user: userId });
  if (!profile) {
    const err = new Error("You have not applied as a tour guide yet");
    err.statusCode = 400;
    throw err;
  }
  if (profile.status !== "approved") {
    const err = new Error("Your tour guide profile is not approved yet");
    err.statusCode = 403;
    throw err;
  }
  return profile;
}

/**
 * POST /api/guides/apply
 */
exports.applyAsGuide = async (req, res) => {
  try {
    const userId = req.user._id;
    const {
      location,
      bio,
      languages,
      experienceYears,
      idType,
      idNumber,
      idDocumentUrl,
      faceImageUrl,
      licenseUrl,
    } = req.body;

    if (!location) {
      return res.status(400).json({
        success: false,
        message: "location is required",
      });
    }

    let profile = await GuideProfile.findOne({ user: userId });

    if (profile && profile.status === "approved") {
      return res.status(400).json({
        success: false,
        message: "You are already an approved tour guide",
      });
    }

    if (!profile) {
      profile = await GuideProfile.create({
        user: userId,
        location,
        bio,
        languages,
        experienceYears,
        idType,
        idNumber,
        idDocumentUrl,
        faceImageUrl,
        licenseUrl,
        status: "pending",
      });
    } else {
      profile.location = location;
      if (bio !== undefined) profile.bio = bio;
      if (languages !== undefined) profile.languages = languages;
      if (experienceYears !== undefined)
        profile.experienceYears = experienceYears;
      profile.idType = idType;
      profile.idNumber = idNumber;
      profile.idDocumentUrl = idDocumentUrl;
      profile.faceImageUrl = faceImageUrl;
      profile.licenseUrl = licenseUrl;
      profile.status = "pending";
      profile.rejectionReason = undefined;
      profile.rejectedAt = undefined;
      await profile.save();
    }

    return res.status(201).json({
      success: true,
      message:
        "Tour guide application submitted successfully. Admin will review your KYC.",
      profile,
    });
  } catch (error) {
    console.error("❌ applyAsGuide error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to submit tour guide application",
      error: error.message,
    });
  }
};

/**
 * GET /api/guides/me
 */
exports.getMyGuideProfile = async (req, res) => {
  try {
    const profile = await GuideProfile.findOne({
      user: req.user._id,
    }).populate("user", "fullName email");

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "You have not created a tour guide profile yet",
      });
    }

    return res.json({
      success: true,
      profile,
    });
  } catch (error) {
    console.error("❌ getMyGuideProfile error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch tour guide profile",
      error: error.message,
    });
  }
};

/**
 * POST /api/guides/packages
 */
exports.createTourPackage = async (req, res) => {
  try {
    const guideProfile = await getApprovedGuideProfile(req.user._id);

    const {
      title,
      description,
      location,
      itinerary,
      photos,
      price,
      currency,
      maxGroupSize,
    } = req.body;

    if (!title || !price) {
      return res.status(400).json({
        success: false,
        message: "title and price are required",
      });
    }

    const activeCount = await GuidePackage.countDocuments({
      guide: guideProfile._id,
      status: "active",
    });

    if (activeCount >= 4) {
      return res.status(400).json({
        success: false,
        message:
          "You already have 4 active packages. Please deactivate one to create a new package.",
      });
    }

    const pkg = await GuidePackage.create({
      guide: guideProfile._id,
      title,
      description,
      location: location || guideProfile.location,
      itinerary,
      photos,
      price,
      currency,
      maxGroupSize,
      status: "active",
    });

    return res.status(201).json({
      success: true,
      message: "Tour package created successfully",
      package: pkg,
    });
  } catch (error) {
    console.error("❌ createTourPackage error:", error);
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      message: error.message || "Failed to create tour package",
    });
  }
};

/**
 * GET /api/guides/packages/my
 */
exports.getMyTourPackages = async (req, res) => {
  try {
    const guideProfile = await getApprovedGuideProfile(req.user._id);

    const packages = await GuidePackage.find({
      guide: guideProfile._id,
    }).sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: packages.length,
      packages,
    });
  } catch (error) {
    console.error("❌ getMyTourPackages error:", error);
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      message: error.message || "Failed to fetch tour packages",
    });
  }
};

/**
 * GET /api/guides/packages/public
 */
exports.getPublicTourPackages = async (req, res) => {
  try {
    const { location, guideId } = req.query;

    const filter = { status: "active" };

    if (location) {
      filter.location = new RegExp(location, "i");
    }

    if (guideId) {
      filter.guide = guideId;
    }

    const packages = await GuidePackage.find(filter)
      .populate({
        path: "guide",
        match: { status: "approved" },
        populate: { path: "user", select: "fullName" },
      })
      .sort({ createdAt: -1 });

    const filtered = packages.filter((p) => p.guide);

    return res.json({
      success: true,
      count: filtered.length,
      packages: filtered,
    });
  } catch (error) {
    console.error("❌ getPublicTourPackages error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch tour packages",
      error: error.message,
    });
  }
};

/**
 * POST /api/guides/bookings
 * Body: { packageId, date (YYYY-MM-DD), guestsCount }
 */
exports.bookTourPackage = async (req, res) => {
  try {
    const user = req.user;
    const { packageId, date, guestsCount = 1 } = req.body;

    if (!packageId || !date) {
      return res.status(400).json({
        success: false,
        message: "packageId and date are required",
      });
    }

    const pkg = await GuidePackage.findById(packageId).populate("guide");
    if (!pkg || pkg.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Tour package not found or not active",
      });
    }

    const guideProfile = await GuideProfile.findById(pkg.guide._id);
    if (!guideProfile || guideProfile.status !== "approved") {
      return res.status(400).json({
        success: false,
        message: "Guide is not approved",
      });
    }

    // One trip per day logic
    const existingBooking = await GuideBooking.findOne({
      guide: guideProfile._id,
      date,
      status: { $in: ["pending", "confirmed"] },
    });

    if (existingBooking) {
      return res.status(400).json({
        success: false,
        message:
          "This guide is already booked for that date. Please choose another date.",
      });
    }

    const guests = Number(guestsCount) || 1;
    if (guests > pkg.maxGroupSize) {
      return res.status(400).json({
        success: false,
        message: `Maximum group size for this package is ${pkg.maxGroupSize}`,
      });
    }

    const totalAmount = pkg.price * guests;

    // Wallet handling
    let wallet = await Wallet.findOne({ user: user._id });
    if (!wallet) {
      wallet = await Wallet.create({ user: user._id, balance: 0 });
    }

    if (wallet.balance < totalAmount) {
      return res.status(400).json({
        success: false,
        message: "Insufficient wallet balance for this tour booking",
      });
    }

    wallet.balance -= totalAmount;
    await wallet.save();

    const txn = await Transaction.create({
      user: user._id,
      type: "booking",
      amount: totalAmount,
      status: "completed",
      refCode: createRefCode("TGB"),
    });

    const booking = await GuideBooking.create({
      user: user._id,
      guide: guideProfile._id,
      package: pkg._id,
      date,
      guestsCount: guests,
      amountPaid: totalAmount,
      currency: pkg.currency || "NGN",
      status: "confirmed",
      paymentStatus: "held",
    });

    // 🔔 Email to user (non-blocking)
    try {
      const freshUser = await User.findById(user._id).select("email fullName");
      await sendTourBookingEmail({
        user: freshUser || user,
        guideProfile,
        pkg,
        booking,
      });
    } catch (err) {
      console.error("⚠️ Failed to trigger tour booking email:", err.message);
    }

    return res.status(201).json({
      success: true,
      message:
        "Tour package booked successfully. Payment is held until the tour is completed.",
      booking,
      transaction: txn,
    });
  } catch (error) {
    console.error("❌ bookTourPackage error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to book tour package",
      error: error.message,
    });
  }
};

/**
 * GET /api/guides/bookings/my
 */
exports.getMyTourBookings = async (req, res) => {
  try {
    const bookings = await GuideBooking.find({
      user: req.user._id,
    })
      .populate({
        path: "package",
        populate: { path: "guide" },
      })
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    console.error("❌ getMyTourBookings error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch tour bookings",
      error: error.message,
    });
  }
};

/**
 * GET /api/guides/bookings/guide
 */
exports.getBookingsForGuide = async (req, res) => {
  try {
    const guideProfile = await getApprovedGuideProfile(req.user._id);

    const bookings = await GuideBooking.find({
      guide: guideProfile._id,
    })
      .populate("user", "fullName email")
      .populate("package")
      .sort({ date: 1 });

    return res.json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    console.error("❌ getBookingsForGuide error:", error);
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      message: error.message || "Failed to fetch guide bookings",
    });
  }
};

/**
 * POST /api/guides/reviews
 */
exports.createGuideReview = async (req, res) => {
  try {
    const userId = req.user._id;
    const { bookingId, rating, comment } = req.body;

    if (!bookingId || !rating) {
      return res.status(400).json({
        success: false,
        message: "bookingId and rating are required",
      });
    }

    const booking = await GuideBooking.findById(bookingId).populate(
      "package guide"
    );
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    if (String(booking.user) !== String(userId)) {
      return res.status(403).json({
        success: false,
        message: "You can only review your own bookings",
      });
    }

    if (booking.status !== "completed") {
      return res.status(400).json({
        success: false,
        message:
          "You can only review a tour after it has been marked as completed",
      });
    }

    const existing = await GuideReview.findOne({
      booking: booking._id,
      user: userId,
    });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: "You have already reviewed this tour",
      });
    }

    const review = await GuideReview.create({
      booking: booking._id,
      user: userId,
      guide: booking.guide,
      package: booking.package,
      rating,
      comment,
    });

    return res.status(201).json({
      success: true,
      message: "Review submitted successfully",
      review,
    });
  } catch (error) {
    console.error("❌ createGuideReview error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to submit review",
      error: error.message,
    });
  }
};

/**
 * GET /api/guides/:guideId/reviews
 */
exports.getGuideReviews = async (req, res) => {
  try {
    const { guideId } = req.params;

    const reviews = await GuideReview.find({ guide: guideId })
      .populate("user", "fullName")
      .populate("package", "title")
      .sort({ createdAt: -1 });

    const avg =
      reviews.length > 0
        ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        : 0;

    return res.json({
      success: true,
      averageRating: avg,
      count: reviews.length,
      reviews,
    });
  } catch (error) {
    console.error("❌ getGuideReviews error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch guide reviews",
      error: error.message,
    });
  }
};
