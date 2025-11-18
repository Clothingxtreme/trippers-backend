// models/flightBooking.model.js
const mongoose = require("mongoose");

const flightBookingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", // using your main user.model.js
      required: true,
    },
    amadeusOrderId: {
      type: String,
    },
    pnr: {
      type: String,
    },
    origin: {
      type: String,
      required: true,
    },
    destination: {
      type: String,
      required: true,
    },
    departureDate: {
      type: String,
      required: true,
    },
    returnDate: {
      type: String,
    },
    totalAmount: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "confirmed", "failed", "cancelled"],
      default: "confirmed",
    },
    rawOffer: {
      type: Object,
    },
    rawOrder: {
      type: Object,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("FlightBooking", flightBookingSchema);
