// routes/guideAdmin.routes.js
const express = require("express");
const router = express.Router();

const {
  getAllGuides,
  approveGuide,
  rejectGuide,
  markGuideBookingCompleted,
  releaseGuideBookingPayment,
  refundGuideBookingPayment,
} = require("../controllers/guideAdmin.controller");

const { protect, restrictTo } = require("../middlewares/auth.middleware");

// All these are admin-only
router.get("/", protect, restrictTo("admin"), getAllGuides);
router.patch("/:id/approve", protect, restrictTo("admin"), approveGuide);
router.patch("/:id/reject", protect, restrictTo("admin"), rejectGuide);

router.patch(
  "/bookings/:id/complete",
  protect,
  restrictTo("admin"),
  markGuideBookingCompleted
);

router.patch(
  "/bookings/:id/release-payment",
  protect,
  restrictTo("admin"),
  releaseGuideBookingPayment
);

router.patch(
  "/bookings/:id/refund",
  protect,
  restrictTo("admin"),
  refundGuideBookingPayment
);

module.exports = router;
