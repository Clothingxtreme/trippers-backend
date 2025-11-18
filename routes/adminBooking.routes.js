// routes/adminBooking.routes.js
const express = require("express");
const router = express.Router();

const {
  getEventBookingsAdmin,
  cancelEventBookingAdmin,
} = require("../controllers/adminBooking.controller");
const { protect, restrictTo } = require("../middlewares/auth.middleware");

// admin-only
router.use(protect, restrictTo("admin"));

router.get("/events", getEventBookingsAdmin);
router.patch("/events/:id/cancel", cancelEventBookingAdmin);

module.exports = router;
