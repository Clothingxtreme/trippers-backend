const mongoose = require("mongoose");

const pendingTopupSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  amount: { type: Number, required: true },
  reference: { type: String, required: true, unique: true },
  gateway: { type: String, enum: ["paystack", "stripe"], default: "paystack" },
  status: { type: String, enum: ["pending", "successful", "failed"], default: "pending" },
}, { timestamps: true });

module.exports = mongoose.model("PendingTopup", pendingTopupSchema);
