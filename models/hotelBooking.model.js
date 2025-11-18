// models/hotelBooking.model.js
const mongoose = require("mongoose");

const hotelBookingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    amadeusBookingId: {
      type: String,
    },
    hotelName: {
      type: String,
    },
    hotelId: {
      type: String,
    },
    cityCode: {
      type: String,
    },
    checkInDate: {
      type: String,
      required: true,
    },
    checkOutDate: {
      type: String,
      required: true,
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
    guestsCount: {
      type: Number,
      default: 1,
    },
    rawOffer: {
      type: Object,
    },
    rawBooking: {
      type: Object,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("HotelBooking", hotelBookingSchema);
