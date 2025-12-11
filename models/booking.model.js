// models/booking.model.js
const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    // For authenticated users this is set.
    // For guest bookings this can be undefined.
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },

    // Guest details (for non-authenticated bookings)
    customerName: {
      type: String,
      trim: true,
    },
    customerEmail: {
      type: String,
      trim: true,
    },

    event: {
      type: mongoose.Schema.Types.ObjectId,
      required: true, // can be internal Event or ExternalEvent ID
    },
    seats: {
      type: Number,
      default: 1,
      min: 1,
    },
    amountPaid: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ["confirmed", "cancelled"],
      default: "confirmed",
    },
  },
  { timestamps: true }
);

bookingSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("Booking", bookingSchema);
