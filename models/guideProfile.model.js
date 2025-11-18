// models/guideProfile.model.js
const mongoose = require("mongoose");

const guideProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    location: {
      type: String,
      required: true, // e.g. "Lagos, Nigeria"
      trim: true,
    },
    bio: {
      type: String,
    },
    languages: [String],
    experienceYears: {
      type: Number,
      default: 0,
    },

    // KYC fields
    idType: {
      type: String, // "NIN", "Int'l Passport", etc.
    },
    idNumber: {
      type: String,
    },
    idDocumentUrl: {
      type: String, // file/image URL
    },
    faceImageUrl: {
      type: String, // selfie / face ID image URL
    },
    licenseUrl: {
      type: String, // Tour guide / tourism license image URL
    },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    approvedAt: {
      type: Date,
    },
    rejectedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
    },
  },
  { timestamps: true }
);

guideProfileSchema.index({ location: 1, status: 1 });

module.exports = mongoose.model("GuideProfile", guideProfileSchema);
