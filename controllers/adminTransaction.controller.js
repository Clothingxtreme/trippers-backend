// controllers/adminTransaction.controller.js
const Transaction = require("../models/transaction.model");
const User = require("../models/user.model");

/**
 * Helper: build filter for transactions
 */
function buildTransactionFilter({
  userId,
  type,
  status,
  minAmount,
  maxAmount,
  from,
  to,
}) {
  const filter = {};

  if (userId) {
    filter.user = userId;
  }
  if (type) {
    filter.type = type;
  }
  if (status) {
    filter.status = status;
  }
  if (minAmount || maxAmount) {
    filter.amount = {};
    if (minAmount) filter.amount.$gte = Number(minAmount);
    if (maxAmount) filter.amount.$lte = Number(maxAmount);
  }
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }

  return filter;
}

/**
 * GET /api/admin/transactions
 * Query: page?, limit?, userId?, type?, status?, minAmount?, maxAmount?, from?, to?
 */
exports.getAllTransactions = async (req, res) => {
  try {
    const page = parseInt(req.query.page || "1", 10);
    const limit = parseInt(req.query.limit || "50", 10);
    const skip = (page - 1) * limit;

    const { userId, type, status, minAmount, maxAmount, from, to } = req.query;

    const filter = buildTransactionFilter({
      userId,
      type,
      status,
      minAmount,
      maxAmount,
      from,
      to,
    });

    const [total, transactions] = await Promise.all([
      Transaction.countDocuments(filter),
      Transaction.find(filter)
        .populate("user", "fullName email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
    ]);

    return res.json({
      success: true,
      total,
      page,
      limit,
      results: transactions.length,
      transactions,
    });
  } catch (error) {
    console.error("❌ getAllTransactions error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch transactions",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/transactions/user/:userId
 * Query: page?, limit?, type?, status?, from?, to?
 */
exports.getUserTransactionsAdmin = async (req, res) => {
  try {
    const page = parseInt(req.query.page || "1", 10);
    const limit = parseInt(req.query.limit || "50", 10);
    const skip = (page - 1) * limit;

    const { userId } = req.params;
    const { type, status, from, to } = req.query;

    const user = await User.findById(userId).select("fullName email");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const filter = buildTransactionFilter({
      userId,
      type,
      status,
      from,
      to,
    });

    const [total, transactions] = await Promise.all([
      Transaction.countDocuments(filter),
      Transaction.find(filter)
        .populate("user", "fullName email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
    ]);

    return res.json({
      success: true,
      user,
      total,
      page,
      limit,
      results: transactions.length,
      transactions,
    });
  } catch (error) {
    console.error("❌ getUserTransactionsAdmin error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch user transactions",
      error: error.message,
    });
  }
};
