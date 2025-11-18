// models/guideBooking.model.js
const mongoose = require("mongoose");

const guideBookingSchema = new mongoose.Schema(
  {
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
    // YYYY-MM-DD for easy comparison
    date: {
      type: String,
      required: true,
    },
    guestsCount: {
      type: Number,
      default: 1,
    },
    amountPaid: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: "NGN",
    },
    status: {
      type: String,
      enum: ["pending", "confirmed", "completed", "cancelled"],
      default: "confirmed",
    },
    // Escrow-style field: money is held for this booking
    paymentStatus: {
      type: String,
      enum: ["held", "released", "refunded"],
      default: "held",
    },
  },
  { timestamps: true }
);

guideBookingSchema.index({ guide: 1, date: 1, status: 1 });

module.exports = mongoose.model("GuideBooking", guideBookingSchema);
