// routes/externalEvent.routes.js
const express = require("express");
const router = express.Router();

const {
  getExternalEventPricingPreview,
  createExternalEvent,
  getMyExternalEvents,
} = require("../controllers/externalEvent.controller");

const {
  protectOrganizer,
  protect,
  restrictTo,
} = require("../middlewares/auth.middleware");

/**
 * GET /api/external-events/pricing-preview
 * Query: ticketPrice, withAgent=true|false
 * (Organizer uses this before creating event to see breakdown)
 */
router.get("/pricing-preview", protectOrganizer, getExternalEventPricingPreview);

/**
 * POST /api/external-events/create
 * Create a new external event (B2B organizer side)
 */
router.post("/create", protectOrganizer, createExternalEvent);

/**
 * GET /api/external-events/my
 * List external events created by current organizer
 */
router.get("/my", protectOrganizer, getMyExternalEvents);

module.exports = router;
