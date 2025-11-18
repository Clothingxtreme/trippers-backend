// models/guidePackage.model.js
const mongoose = require("mongoose");

const guidePackageSchema = new mongoose.Schema(
  {
    guide: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GuideProfile",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
    },
    location: {
      type: String,
      required: true, // usually same as guide.location
    },
    itinerary: [
      {
        type: String,
      },
    ],
    photos: [String],
    price: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: "NGN",
    },
    maxGroupSize: {
      type: Number,
      default: 10,
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
  },
  { timestamps: true }
);

guidePackageSchema.index({ guide: 1, status: 1 });

module.exports = mongoose.model("GuidePackage", guidePackageSchema);
