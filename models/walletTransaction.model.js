const mongoose = require("mongoose");

const walletTransactionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  amount: { type: Number, required: true },
  type: { type: String, enum: ["credit", "debit"], required: true },
  reference: { type: String, required: true, unique: true },
  gateway: { type: String, enum: ["paystack", "stripe"], default: "paystack" },
  meta: { type: Object },
}, { timestamps: true });

module.exports = mongoose.model("WalletTransaction", walletTransactionSchema);
