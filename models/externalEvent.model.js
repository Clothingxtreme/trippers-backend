const mongoose = require('mongoose');

const externalEventSchema = new mongoose.Schema({
  organizerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organizer' },
  eventName: String,
  date: Date,
  location: String,
  ticketPrice: Number,
  eventType: { type: String, enum: ['free', 'paid'] },
  withAgent: Boolean,
  minAttendees: Number,
  commissionType: String,
  commissionAmount: Number,
  maxCapacity: Number,
  flyerUrl: String,
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' }
}, { timestamps: true });

module.exports = mongoose.model('ExternalEvent', externalEventSchema);