// routes/eventReview.routes.js
const express = require("express");
const router = express.Router();

const {
  createEventReview,
  getEventReviews,
} = require("../controllers/eventReview.controller");
const { protect, restrictTo } = require("../middlewares/auth.middleware");

// Public: get reviews for an event
router.get("/:eventId", getEventReviews);

// Logged-in user (user or vendor) can create review
router.post("/", protect, restrictTo("user", "vendor"), createEventReview);

module.exports = router;
