// controllers/guideAvailability.controller.js
const GuideBooking = require("../models/guideBooking.model");
const GuideProfile = require("../models/guideProfile.model");

/**
 * GET /api/guides/:guideId/unavailable-dates
 *
 * Returns a list of dates where this guide is already booked
 * (status: pending or confirmed).
 *
 * This is useful for calendar UI so users can't pick those dates.
 */
exports.getGuideUnavailableDates = async (req, res) => {
  try {
    const { guideId } = req.params;

    if (!guideId) {
      return res.status(400).json({
        success: false,
        message: "guideId is required",
      });
    }

    const guide = await GuideProfile.findById(guideId);

    if (!guide) {
      return res.status(404).json({
        success: false,
        message: "Guide not found",
      });
    }

    // We only care about bookings that still block the day:
    // pending/confirmed tours.
    const bookings = await GuideBooking.find({
      guide: guideId,
      status: { $in: ["pending", "confirmed"] },
    }).select("date");

    // Extract unique dates
    const datesSet = new Set();
    bookings.forEach((b) => {
      if (b.date) {
        datesSet.add(b.date);
      }
    });

    const unavailableDates = Array.from(datesSet);

    return res.json({
      success: true,
      guideId,
      unavailableDates,
    });
  } catch (error) {
    console.error("❌ getGuideUnavailableDates error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch guide unavailable dates",
      error: error.message,
    });
  }
};
