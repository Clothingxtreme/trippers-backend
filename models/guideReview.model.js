// models/guideReview.model.js
const mongoose = require("mongoose");

const guideReviewSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GuideBooking",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    guide: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GuideProfile",
      required: true,
    },
    package: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GuidePackage",
      required: true,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: true,
    },
    comment: {
      type: String,
    },
  },
  { timestamps: true }
);

guideReviewSchema.index({ booking: 1, user: 1 }, { unique: true });

module.exports = mongoose.model("GuideReview", guideReviewSchema);
