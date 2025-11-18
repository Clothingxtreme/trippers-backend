// controllers/guideAdmin.controller.js
const GuideProfile = require("../models/guideProfile.model");
const GuideBooking = require("../models/guideBooking.model");
const Wallet = require("../models/wallet.model");
const Transaction = require("../models/transaction.model");
const User = require("../models/user.model");
const {
  sendGuideApprovalEmail,
  sendGuidePayoutEmail,
  sendTourRefundEmail,
} = require("../services/notification.service");

function createRefCode(prefix = "TGA") {
  return `${prefix}${Date.now()}${Math.floor(Math.random() * 1000)}`;
}

/**
 * GET /api/admin/guides
 * Query: status?, location?
 */
exports.getAllGuides = async (req, res) => {
  try {
    const { status, location } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (location) filter.location = new RegExp(location, "i");

    const guides = await GuideProfile.find(filter)
      .populate("user", "fullName email")
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: guides.length,
      guides,
    });
  } catch (error) {
    console.error("❌ getAllGuides error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch guides",
      error: error.message,
    });
  }
};

/**
 * PATCH /api/admin/guides/:id/approve
 * - Limit 30 approved guides per location
 */
exports.approveGuide = async (req, res) => {
  try {
    const { id } = req.params;

    const guide = await GuideProfile.findById(id);
    if (!guide) {
      return res.status(404).json({
        success: false,
        message: "Guide not found",
      });
    }

    if (!guide.location) {
      return res.status(400).json({
        success: false,
        message: "Guide has no location set",
      });
    }

    const approvedCount = await GuideProfile.countDocuments({
      location: guide.location,
      status: "approved",
      _id: { $ne: guide._id },
    });

    if (approvedCount >= 30) {
      return res.status(400).json({
        success: false,
        message:
          "Location already has 30 approved guides. Please reject or deactivate someone before approving another.",
      });
    }

    guide.status = "approved";
    guide.approvedAt = new Date();
    guide.rejectedAt = undefined;
    guide.rejectionReason = undefined;
    await guide.save();

    // 🔔 Email the guide
    try {
      const user = await User.findById(guide.user).select("email fullName");
      await sendGuideApprovalEmail({ user, guideProfile: guide });
    } catch (err) {
      console.error("⚠️ Failed to send guide approval email:", err.message);
    }

    return res.json({
      success: true,
      message: "Guide approved successfully",
      guide,
    });
  } catch (error) {
    console.error("❌ approveGuide error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to approve guide",
      error: error.message,
    });
  }
};

/**
 * PATCH /api/admin/guides/:id/reject
 * Body: { reason? }
 */
exports.rejectGuide = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const guide = await GuideProfile.findById(id);
    if (!guide) {
      return res.status(404).json({
        success: false,
        message: "Guide not found",
      });
    }

    guide.status = "rejected";
    guide.rejectedAt = new Date();
    guide.rejectionReason = reason || "Not specified";
    await guide.save();

    return res.json({
      success: true,
      message: "Guide rejected successfully",
      guide,
    });
  } catch (error) {
    console.error("❌ rejectGuide error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to reject guide",
      error: error.message,
    });
  }
};

/**
 * PATCH /api/admin/guides/bookings/:id/complete
 * - Mark tour booking as completed (enable review)
 */
exports.markGuideBookingCompleted = async (req, res) => {
  try {
    const { id } = req.params;

    const booking = await GuideBooking.findById(id);
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Guide booking not found",
      });
    }

    booking.status = "completed";
    await booking.save();

    return res.json({
      success: true,
      message: "Guide booking marked as completed",
      booking,
    });
  } catch (error) {
    console.error("❌ markGuideBookingCompleted error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to mark booking as completed",
      error: error.message,
    });
  }
};

/**
 * PATCH /api/admin/guides/bookings/:id/release-payment
 * - Release held payment to guide's wallet (escrow release)
 */
exports.releaseGuideBookingPayment = async (req, res) => {
  try {
    const { id } = req.params;

    const booking = await GuideBooking.findById(id);
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Guide booking not found",
      });
    }

    if (booking.paymentStatus !== "held") {
      return res.status(400).json({
        success: false,
        message: `Payment status is '${booking.paymentStatus}', only 'held' payments can be released`,
      });
    }

    if (booking.status !== "completed") {
      return res.status(400).json({
        success: false,
        message:
          "Booking must be marked as completed before releasing payment to guide",
      });
    }

    const guideProfile = await GuideProfile.findById(booking.guide);
    if (!guideProfile) {
      return res.status(404).json({
        success: false,
        message: "Guide profile not found",
      });
    }

    const guideUserId = guideProfile.user;

    let guideWallet = await Wallet.findOne({ user: guideUserId });
    if (!guideWallet) {
      guideWallet = await Wallet.create({ user: guideUserId, balance: 0 });
    }

    guideWallet.balance += booking.amountPaid;
    await guideWallet.save();

    const txn = await Transaction.create({
      user: guideUserId,
      type: "guide_payout",
      amount: booking.amountPaid,
      status: "completed",
      refCode: createRefCode("TGP"),
    });

    booking.paymentStatus = "released";
    await booking.save();

    // 🔔 notify guide
    try {
      const guideUser = await User.findById(guideUserId).select(
        "email fullName"
      );
      await sendGuidePayoutEmail({ guideUser, booking });
    } catch (err) {
      console.error("⚠️ Failed to send guide payout email:", err.message);
    }

    return res.json({
      success: true,
      message: "Guide payment released successfully",
      booking,
      transaction: txn,
    });
  } catch (error) {
    console.error("❌ releaseGuideBookingPayment error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to release guide payment",
      error: error.message,
    });
  }
};

/**
 * PATCH /api/admin/guides/bookings/:id/refund
 * - Refund held payment back to user's wallet (e.g., cancellation / dispute)
 */
exports.refundGuideBookingPayment = async (req, res) => {
  try {
    const { id } = req.params;

    const booking = await GuideBooking.findById(id);
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Guide booking not found",
      });
    }

    if (booking.paymentStatus !== "held") {
      return res.status(400).json({
        success: false,
        message: `Payment status is '${booking.paymentStatus}', only 'held' payments can be refunded`,
      });
    }

    // Optional: force cancel
    booking.status = "cancelled";

    let userWallet = await Wallet.findOne({ user: booking.user });
    if (!userWallet) {
      userWallet = await Wallet.create({ user: booking.user, balance: 0 });
    }

    userWallet.balance += booking.amountPaid;
    await userWallet.save();

    const txn = await Transaction.create({
      user: booking.user,
      type: "refund",
      amount: booking.amountPaid,
      status: "completed",
      refCode: createRefCode("TGR"),
    });

    booking.paymentStatus = "refunded";
    await booking.save();

    // 🔔 notify user
    try {
      const user = await User.findById(booking.user).select("email fullName");
      await sendTourRefundEmail({ user, booking });
    } catch (err) {
      console.error("⚠️ Failed to send tour refund email:", err.message);
    }

    return res.json({
      success: true,
      message: "Payment refunded to user successfully",
      booking,
      transaction: txn,
    });
  } catch (error) {
    console.error("❌ refundGuideBookingPayment error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to refund guide payment",
      error: error.message,
    });
  }
};
