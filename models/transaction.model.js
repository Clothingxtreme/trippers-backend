const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  type: {
    type: String,
    enum: ['deposit', 'booking', 'refund', 'admin_credit', 'admin_debit'],
    required: true
  },
  amount: { type: Number, required: true },
  status: { type: String, enum: ['pending', 'completed', 'declined', 'failed'], default: 'completed' },
  refCode: { type: String, default: () => `TXN${Date.now()}` },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Transaction', transactionSchema);
