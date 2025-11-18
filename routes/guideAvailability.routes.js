// routes/guideAvailability.routes.js
const express = require("express");
const router = express.Router();

const {
  getGuideUnavailableDates,
} = require("../controllers/guideAvailability.controller");

const { protect } = require("../middlewares/auth.middleware");

/**
 * GET /api/guides/:guideId/unavailable-dates
 *
 * We protect it so only logged-in users hit it, but you can
 * remove `protect` if you want it to be public.
 */
router.get("/:guideId/unavailable-dates", protect, getGuideUnavailableDates);

module.exports = router;
