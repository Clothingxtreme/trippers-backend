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
      if (event.status !== 'active') {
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
    const pageNum = parseInt(req.query.page, 10) || 1;
    const limitNum = parseInt(req.query.limit, 10) || 10;
    const keyword = (req.query.keyword || "").trim();
    const skip = (pageNum - 1) * limitNum;

    const baseQuery = { user: req.user.id };

    // total bookings for this user (no keyword filter)
    const total = await Booking.countDocuments(baseQuery);

    // get bookings for this page
    let rawBookings = await Booking.find(baseQuery)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    if (!rawBookings.length) {
      return res.json({
        total,
        page: pageNum,
        limit: limitNum,
        results: 0,
        bookings: [],
      });
    }

    const eventIds = rawBookings
      .filter(b => b.event)
      .map(b => b.event.toString());

    const [events, externalEvents] = await Promise.all([
      Event.find({ _id: { $in: eventIds } }).lean(),
      ExternalEvent.find({ _id: { $in: eventIds } }).lean(),
    ]);

    const eventMap = new Map();
    events.forEach(e => eventMap.set(e._id.toString(), { ...e, source: "internal" }));
    externalEvents.forEach(e => eventMap.set(e._id.toString(), { ...e, source: "external" }));

    let bookings = rawBookings
      .map(b => {
        const ev = b.event ? eventMap.get(b.event.toString()) : null;
        if (!ev) return null;

        const bookingObj = {
          id: b._id,
          eventTitle: ev.title || "Untitled event",
          eventDate: ev.date || null,
          location: ev.location || ev.venue || "",
          bookingDate: b.createdAt || b.updatedAt || null,
          seats: b.seats || b.numberOfTickets || 0,
          amountPaid: b.amountPaid || b.totalAmount || 0,
          status: b.status || "active",
          paymentMethod: b.paymentMethod || "wallet",
        };

        return bookingObj;
      })
      .filter(Boolean);

    if (keyword) {
      const kw = keyword.toLowerCase();
      bookings = bookings.filter(b =>
        b.eventTitle.toLowerCase().includes(kw)
      );
    }

    return res.json({
      total,
      page: pageNum,
      limit: limitNum,
      results: bookings.length,
      bookings,
    });
  } catch (err) {
    console.error("getUserBookings error:", err);
    return res.status(500).json({ message: "Server error" });
  }
};


