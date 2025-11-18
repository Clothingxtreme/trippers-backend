// models/eventReview.model.js
const mongoose = require("mongoose");

const eventReviewSchema = new mongoose.Schema(
  {
    event: {
      // Can be internal Event or ExternalEvent
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: true,
    },
    comment: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
  },
  {
    timestamps: true,
  }
);

// Ensure user can only review an event once
eventReviewSchema.index({ event: 1, user: 1 }, { unique: true });

module.exports = mongoose.model("EventReview", eventReviewSchema);
