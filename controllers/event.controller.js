const Event = require('../models/event.model');
const ExternalEvent = require('../models/externalEvent.model');

// CREATE Event (Vendor)
exports.createEvent = async (req, res) => {
  try {
    const event = await Event.create({ ...req.body, host: req.user.id });
    res.status(201).json({ message: 'Event created', event });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET All Events (Public)
exports.getEvents = async (req, res) => {
  try {
    const events = await Event.find().populate('host', 'fullName email');
    res.json(events);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET Single Event
exports.getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).populate('host', 'fullName email');
    if (!event) return res.status(404).json({ message: 'Event not found' });
    res.json(event);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// UPDATE Event (Vendor only)
exports.updateEvent = async (req, res) => {
  try {
    const event = await Event.findOneAndUpdate(
      { _id: req.params.id, host: req.user.id },
      req.body,
      { new: true }
    );
    if (!event) return res.status(404).json({ message: 'Event not found or unauthorized' });
    res.json({ message: 'Event updated', event });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// DELETE Event (Vendor only)
exports.deleteEvent = async (req, res) => {
  try {
    const event = await Event.findOneAndDelete({ _id: req.params.id, host: req.user.id });
    if (!event) return res.status(404).json({ message: 'Event not found or unauthorized' });
    res.json({ message: 'Event deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getAllEvents = async (req, res) => {
  try {
    const { page = 1, limit = 10, keyword = '' } = req.query;

    const query = {
      status: 'active',
    };

    if (keyword) {
      query['$or'] = [
        { title: { $regex: keyword, $options: 'i' } },
        { description: { $regex: keyword, $options: 'i' } }
      ];
    }

    const total = await Event.countDocuments(query);

    const events = await Event.find(query)
      .sort({ date: 1 }) // optional: sort upcoming first
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      results: events.length,
      events
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getPublicEvents = async (req, res) => {
  try {
    const events = await ExternalEvent.find({ status: 'approved' }).sort({ date: 1 });
    res.json({
      success: true,
      count: events.length,
      events,
    });
  } catch (err) {
    console.error('Public event fetch error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};