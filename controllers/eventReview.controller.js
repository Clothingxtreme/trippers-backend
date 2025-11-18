// controllers/eventReview.controller.js
const EventReview = require("../models/eventReview.model");
const Booking = require("../models/booking.model");
const Event = require("../models/event.model");
const ExternalEvent = require("../models/externalEvent.model");

/**
 * POST /api/event-reviews
 * Body: { eventId, rating, comment? }
 *
 * Rules:
 * - Must be logged in
 * - Must have a booking for this event
 * - Only one review per user per event
 */
exports.createEventReview = async (req, res) => {
  try {
    const userId = req.user._id;
    const { eventId, rating, comment } = req.body;

    if (!eventId || !rating) {
      return res.status(400).json({
        success: false,
        message: "eventId and rating are required",
      });
    }

    const numericRating = Number(rating);
    if (Number.isNaN(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({
        success: false,
        message: "rating must be a number between 1 and 5",
      });
    }

    // Check event exists (internal OR external)
    const [internalEvent, externalEvent] = await Promise.all([
      Event.findById(eventId),
      ExternalEvent.findById(eventId),
    ]);

    if (!internalEvent && !externalEvent) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    // Check user has a booking for this event
    const booking = await Booking.findOne({
      user: userId,
      event: eventId,
      status: { $ne: "cancelled" },
    });

    if (!booking) {
      return res.status(400).json({
        success: false,
        message:
          "You can only review events that you have booked and that are not cancelled",
      });
    }

    // Check if review already exists
    const existing = await EventReview.findOne({
      user: userId,
      event: eventId,
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: "You have already reviewed this event",
      });
    }

    const review = await EventReview.create({
      event: eventId,
      user: userId,
      rating: numericRating,
      comment,
    });

    return res.status(201).json({
      success: true,
      message: "Review submitted successfully",
      review,
    });
  } catch (error) {
    console.error("❌ createEventReview error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to submit event review",
      error: error.message,
    });
  }
};

/**
 * GET /api/event-reviews/:eventId
 * Public – returns reviews + average rating
 */
exports.getEventReviews = async (req, res) => {
  try {
    const { eventId } = req.params;

    if (!eventId) {
      return res.status(400).json({
        success: false,
        message: "eventId is required in the URL",
      });
    }

    const reviews = await EventReview.find({ event: eventId })
      .populate("user", "fullName")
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
    console.error("❌ getEventReviews error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch event reviews",
      error: error.message,
    });
  }
};
