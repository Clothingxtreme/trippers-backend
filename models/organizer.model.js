const mongoose = require('mongoose');

const organizerSchema = new mongoose.Schema({
  fullName: String,
  email: { type: String, unique: true },
  password: String,
  companyName: String,
  phone: String,
  documentUrl: String,
  payoutAccount: String,
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' }
}, { timestamps: true });

module.exports = mongoose.model('Organizer', organizerSchema);