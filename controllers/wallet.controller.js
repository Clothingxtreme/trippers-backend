const Wallet = require('../models/wallet.model');
const Transaction = require('../models/transaction.model');
const PendingTopup = require("../models/pendingTopup.model");
const { initializeTransaction } = require("../utils/paystack");
const crypto = require("crypto");

exports.getWallet = async (req, res) => {
  try {
    let wallet = await Wallet.findOne({ user: req.user.id });
    if (!wallet) wallet = await Wallet.create({ user: req.user.id });

    res.json({ balance: wallet.balance });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deposit = async (req, res) => {
  try {
    const { amount } = req.body;
    if (!amount || amount <= 0)
      return res.status(400).json({ message: 'Invalid amount' });

    const wallet = await Wallet.findOneAndUpdate(
      { user: req.user.id },
      { $inc: { balance: amount } },
      { new: true, upsert: true }
    );

    await Transaction.create({
      user: req.user.id,
      type: 'deposit',
      amount,
      status: 'completed',
    });

    res.json({
      message: 'Deposit successful',
      balance: wallet.balance,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getTransactions = async (req, res) => {
  try {
    const transactions = await Transaction.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.json(transactions);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.initiateTopup = async (req, res) => {
  const user = req.user;
  const { amount, gateway } = req.body;

  if (!amount || !gateway || gateway !== "paystack") {
    return res.status(400).json({ message: "Invalid request. Only Paystack supported for now." });
  }

  try {
    const reference = `TRP-${crypto.randomBytes(8).toString("hex")}`;
    const callback_url = `${process.env.BASE_URL}/api/webhooks/paystack`;

    // Save to PendingTopup
    await PendingTopup.create({
      userId: user._id,
      amount,
      reference,
      gateway: "paystack",
    });

    const initRes = await initializeTransaction({
      amount: amount * 100, // in kobo
      email: user.email,
      reference,
      callback_url,
    });

    return res.status(200).json({
      gateway: "paystack",
      reference,
      amount,
      authorizationUrl: initRes.data.authorization_url,
    });
  } catch (err) {
    console.error("Paystack init error:", err?.response?.data || err.message);
    return res.status(500).json({ message: "Failed to initialize transaction" });
  }
};
