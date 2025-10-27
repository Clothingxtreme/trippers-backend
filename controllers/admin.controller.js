const Wallet = require('../models/wallet.model');
const Transaction = require('../models/transaction.model');
const User = require('../models/user.model');

// ✅ View all user balances
exports.getAllWallets = async (req, res) => {
  const wallets = await Wallet.find().populate('user', 'fullName email role');
  res.json(wallets);
};

// ✅ View specific user's wallet + transaction history
exports.getUserWalletAndTransactions = async (req, res) => {
  const userId = req.params.userId;
  const wallet = await Wallet.findOne({ user: userId }).populate('user', 'fullName email');
  const transactions = await Transaction.find({ user: userId }).sort({ createdAt: -1 });
  res.json({ wallet, transactions });
};

// ✅ Credit user wallet
exports.creditUser = async (req, res) => {
  const { userId, amount } = req.body;
  if (amount <= 0) return res.status(400).json({ message: 'Invalid amount' });

  const wallet = await Wallet.findOneAndUpdate(
    { user: userId },
    { $inc: { balance: amount } },
    { new: true, upsert: true }
  );

  await Transaction.create({
    user: userId,
    type: 'admin_credit', // ✅ deposit = credit
    amount,
    status: 'completed',
  });

  res.json({ message: 'User credited successfully', balance: wallet.balance });
};

// ✅ Debit user wallet
exports.debitUser = async (req, res) => {
  const { userId, amount } = req.body;
  const wallet = await Wallet.findOne({ user: userId });

  if (!wallet || wallet.balance < amount) {
    return res.status(400).json({ message: 'Insufficient balance' });
  }

  wallet.balance -= amount;
  await wallet.save();

  await Transaction.create({
    user: userId,
    type: 'admin_debit', // ✅ changed from 'withdrawal'
    amount,
    status: 'completed',
  });

  res.json({ message: 'User debited successfully', balance: wallet.balance });
};

// ✅ Manual balance update (override)
exports.editUserBalance = async (req, res) => {
  const { userId, newBalance } = req.body;
  const wallet = await Wallet.findOneAndUpdate(
    { user: userId },
    { balance: newBalance },
    { new: true, upsert: true }
  );

  res.json({ message: 'User balance updated manually', balance: wallet.balance });
};

// ✅ Get all transactions
exports.getAllTransactions = async (req, res) => {
  const transactions = await Transaction.find()
    .populate('user', 'fullName email')
    .sort({ createdAt: -1 });

  res.json(transactions);
};

exports.adminGetAllBookings = async (req, res) => {
  try {
    const { page = 1, limit = 10, keyword = '' } = req.query;

    const skip = (page - 1) * limit;

    // Step 1: Search matching users if keyword applies
    const userQuery = {
      $or: [
        { email: { $regex: keyword, $options: 'i' } },
        { phoneNumber: { $regex: keyword, $options: 'i' } },
        { _id: keyword.match(/^[0-9a-fA-F]{24}$/) ? keyword : null } // userId
      ]
    };

    const matchedUsers = keyword ? await User.find(userQuery).select('_id') : [];
    const matchedUserIds = matchedUsers.map(u => u._id);

    // Step 2: Build booking search query
    const bookingQuery = {
      ...(keyword && {
        $or: [
          { _id: keyword.match(/^[0-9a-fA-F]{24}$/) ? keyword : null }, // Booking ID
          { user: { $in: matchedUserIds } },
          { bookedAt: { $regex: keyword, $options: 'i' } } // works if stored as ISO date string
        ]
      })
    };

    const total = await Booking.countDocuments(bookingQuery);

    const bookings = await Booking.find(bookingQuery)
      .populate('user', 'fullName email phoneNumber')
      .populate('event', 'title date')
      .sort({ bookedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    res.json({
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      results: bookings.length,
      bookings
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};