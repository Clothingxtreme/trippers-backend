const ExternalEvent = require('../models/externalEvent.model');

// Helper to calculate commission
function calculateCommission(price, withAgent) {
  if (price < 5000) return withAgent ? { type: 'flat', amount: 800 } : { type: 'percent', amount: 1.5 };
  if (price >= 5000 && price <= 10000) return withAgent ? { type: 'flat', amount: 1000 } : { type: 'flat', amount: 700 };
  if (price > 20000 && withAgent) return { type: 'percent', amount: 6 };
  return { type: 'flat', amount: 700 };
}

// Organizer submits new event
exports.createExternalEvent = async (req, res) => {
  try {
    const organizerId = req.user.id;
    const { eventName, date, location, ticketPrice, eventType, withAgent, minAttendees, maxCapacity, flyerUrl } = req.body;

    const commission = calculateCommission(ticketPrice, withAgent);

    const event = new ExternalEvent({
      organizerId, eventName, date, location, ticketPrice, eventType,
      withAgent, minAttendees, maxCapacity, flyerUrl,
      commissionType: commission.type,
      commissionAmount: commission.amount
    });

    await event.save();
    res.status(201).json({ message: 'Event submitted for review', event });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};