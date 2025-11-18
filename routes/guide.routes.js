// routes/guide.routes.js
const express = require("express");
const router = express.Router();

const {
  applyAsGuide,
  getMyGuideProfile,
  createTourPackage,
  getMyTourPackages,
  getPublicTourPackages,
  bookTourPackage,
  getMyTourBookings,
  getBookingsForGuide,
  createGuideReview,
  getGuideReviews,
} = require("../controllers/guide.controller");

const { protect } = require("../middlewares/auth.middleware");

// KYC / profile
router.post("/apply", protect, applyAsGuide);
router.get("/me", protect, getMyGuideProfile);

// Packages
router.post("/packages", protect, createTourPackage);
router.get("/packages/my", protect, getMyTourPackages);
router.get("/packages/public", getPublicTourPackages);

// Bookings
router.post("/bookings", protect, bookTourPackage);
router.get("/bookings/my", protect, getMyTourBookings);
router.get("/bookings/guide", protect, getBookingsForGuide);

// Reviews
router.post("/reviews", protect, createGuideReview);
router.get("/:guideId/reviews", getGuideReviews);

module.exports = router;
