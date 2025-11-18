// routes/vendor.routes.js
const express = require("express");
const router = express.Router();

const {
  getVendorDashboard,
  getVendorEvents,
  updateVendorEventStatus,
  getVendorBookings,
} = require("../controllers/vendor.controller");

const { protect, restrictTo } = require("../middlewares/auth.middleware");

// All vendor routes require logged-in vendor
router.use(protect, restrictTo("vendor"));

/**
 * GET /api/vendor/dashboard
 * Vendor stats + recent bookings
 */
router.get("/dashboard", getVendorDashboard);

/**
 * GET /api/vendor/events
 * Vendor events with per-event stats
 * Optional: ?status=active|inactive
 */
router.get("/events", getVendorEvents);

/**
 * PATCH /api/vendor/events/:id/status
 * Body: { status: "active" | "inactive" }
 * Vendor can publish/unpublish their event
 */
router.patch("/events/:id/status", updateVendorEventStatus);

/**
 * GET /api/vendor/bookings
 * Vendor bookings list
 * Optional: ?status=confirmed|cancelled&page=1&limit=10&eventId=<event_id>
 */
router.get("/bookings", getVendorBookings);

module.exports = router;
