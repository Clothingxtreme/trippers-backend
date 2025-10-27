const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: String,
  location: String,
  date: Date,
  price: Number,
  type: {
    type: String,
    enum: ['tour', 'concert', 'tech', 'carnival'],
    default: 'tour'
  },
  seatsAvailable: Number,
  rating: { type: Number, default: 0 },
  host: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  images: [String],

  // ✅ Soft delete status
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active'
  }
}, { timestamps: true });

module.exports = mongoose.model('Event', eventSchema);
