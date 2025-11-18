// models/externalEvent.model.js
const mongoose = require("mongoose");

const externalEventSchema = new mongoose.Schema(
  {
    organizerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organizer",
      required: true,
    },
    eventName: {
      type: String,
      required: true,
      trim: true,
    },
    date: {
      type: Date,
      required: true,
    },
    location: {
      type: String,
      required: true,
      trim: true,
    },
    eventType: {
      type: String,
      enum: ["free", "paid"],
      default: "paid",
    },
    ticketPrice: {
      type: Number,
      default: 0, // for free events, this will be 0
    },
    withAgent: {
      type: Boolean,
      default: false,
    },
    minAttendees: {
      type: Number,
      default: 0,
    },
    maxCapacity: {
      type: Number,
    },

    // Commission logic (existing)
    commissionType: {
      type: String,
      enum: ["flat", "percent", null],
      default: null,
    },
    commissionAmount: {
      type: Number,
      default: 0,
    },

    // 🔥 New: explicit pricing breakdown per ticket
    platformFeePerTicket: {
      type: Number,
      default: 0,
    },
    organizerNetPerTicket: {
      type: Number,
      default: 0,
    },

    // Status: admin-controlled
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("ExternalEvent", externalEventSchema);
