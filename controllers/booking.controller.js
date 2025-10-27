const Booking = require('../models/booking.model');
const Event = require('../models/event.model');
const ExternalEvent = require('../models/externalEvent.model');
const Wallet = require('../models/wallet.model');
const Transaction = require('../models/transaction.model');

exports.createBooking = async (req, res) => {
  try {
    const { eventId, numberOfSeats } = req.body;
    const userId = req.user.id;

    // 1. Validate input
    if (!eventId || !numberOfSeats || isNaN(numberOfSeats) || numberOfSeats < 1) {
      return res.status(400).json({ message: 'Event ID and valid numberOfSeats are required' });
    }

    const seats = parseInt(numberOfSeats);

    // 2. Get event
    let event = await Event.findById(eventId);
    if (!event) {
      event = await ExternalEvent.findById(eventId);
      }
    if (!event) {
        return res.status(404).json({ message: 'Event not found' });
      }
      if (event.status !== 'approved') {
  return res.status(403).json({ message: 'Event not open for booking' });
      }


    // 3. Check seat availability
    if (event.seatsAvailable < seats) {
      return res.status(400).json({ message: 'Not enough seats available' });
    }

    // 4. Check user wallet balance
    const wallet = await Wallet.findOne({ user: userId });
    const ticketPrice = Number(event.price ?? event.ticketPrice); // works for both Event & ExternalEvent
const totalAmount = ticketPrice * Number(seats);

if (isNaN(totalAmount) || totalAmount <= 0) {
  return res.status(400).json({ message: 'Invalid booking amount calculation' });
}

// 5. Check wallet
if (!wallet || Number(wallet.balance) < totalAmount) {
  return res.status(400).json({ message: 'Insufficient wallet balance' });
}

// 6. Deduct amount safely
wallet.balance = Number(wallet.balance) - totalAmount;
await wallet.save();

// Check seats only if the event has seatsAvailable (i.e. internal events)
if (event.seatsAvailable !== undefined && event.seatsAvailable < seats) {
  return res.status(400).json({ message: 'Not enough seats available' });
}

// Only update seats if it's a tracked internal event
if (event.seatsAvailable !== undefined) {
  event.seatsAvailable -= seats;
  await event.save();
}


    // 6. Update event seat count
    event.seatsAvailable -= seats;
    await event.save();

    // 7. Create booking
    const booking = await Booking.create({
      user: userId,
      event: eventId,
      seats,
      amountPaid: totalAmount,
      status: 'active',
    });

    // 8. Log transaction
    await Transaction.create({
      user: userId,
      type: 'booking',
      amount: totalAmount,
      status: 'completed',
      reference: `BOOK-${booking._id}`,
      description: `Booked ${seats} seat(s) for ${event.title}`,
    });

    res.status(201).json({ message: 'Booking successful', booking });
  } catch (err) {
    console.error('Booking error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getUserBookings = async (req, res) => {
  try {
    const { page = 1, limit = 10, keyword = '' } = req.query;

    const query = {
      user: req.user.id,
    };

    if (keyword) {
      query['$or'] = [
        { 'event.title': { $regex: keyword, $options: 'i' } }, // fallback
      ];
    }

    const bookings = await Booking.find(query)
      .populate({
        path: 'event',
        match: keyword ? { title: { $regex: keyword, $options: 'i' } } : {},
      })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    // Filter out null event if not matched during populate
    const filtered = bookings.filter(b => b.event !== null);

    const total = await Booking.countDocuments({ user: req.user.id });

    res.json({
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      results: filtered.length,
      bookings: filtered,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

