const Event = require('../models/event.model');
const ExternalEvent = require('../models/externalEvent.model');

/**
 * Admin only – create new event
 */
const createEvent = async (req, res) => {
  try {
    const event = await Event.create(req.body);
    res.status(201).json({
      success: true,
      message: 'Event created successfully',
      event,
    });
  } catch (err) {
    console.error('Create event error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Admin only – update existing event
 */
const updateEvent = async (req, res) => {
  try {
    const event = await Event.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    if (!event)
      return res.status(404).json({ success: false, message: 'Event not found' });

    res.json({ success: true, message: 'Event updated', event });
  } catch (err) {
    console.error('Update event error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * ✅ Admin only – soft delete event (mark as inactive)
 */
const deleteEvent = async (req, res) => {
  try {
    const event = await Event.findByIdAndUpdate(
      req.params.id,
      { status: 'inactive' },
      { new: true }
    );

    if (!event)
      return res.status(404).json({ success: false, message: 'Event not found' });

    res.json({ success: true, message: 'Event marked as inactive', event });
  } catch (err) {
    console.error('Soft delete event error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Admin only – get all events
 */
const getAllEvents = async (req, res) => {
  try {
    const { location, status, date } = req.query;

    const filter = {};

    if (location) filter.location = new RegExp(location, 'i'); // case-insensitive
    if (status) filter.status = status;
    if (date) {
      const start = new Date(date);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      filter.date = { $gte: start, $lte: end };
    }

    const events = await Event.find(filter).sort({ createdAt: -1 });

    res.json({ success: true, count: events.length, events });
  } catch (err) {
    console.error('Filter error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};


const activateEvent = async (req, res) => {
  try {
    const event = await Event.findByIdAndUpdate(
      req.params.id,
      { status: 'active' },
      { new: true }
    );

    if (!event)
      return res.status(404).json({ success: false, message: 'Event not found' });

    res.json({ success: true, message: 'Event reactivated', event });
  } catch (err) {
    console.error('Activate event error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

const deactivateEvent = async (req, res) => {
  try {
    const event = await Event.findByIdAndUpdate(
      req.params.id,
      { status: 'inactive' },
      { new: true }
    );

    if (!event)
      return res.status(404).json({ success: false, message: 'Event not found' });

    res.json({ success: true, message: 'Event deactivated', event });
  } catch (err) {
    console.error('Deactivate event error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.approveExternalEvent = async (req, res) => {
  try {
    const event = await ExternalEvent.findByIdAndUpdate(
      req.params.id,
      { status: 'approved' },
      { new: true }
    );

    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    res.json({ message: 'Event approved successfully', event });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * ✅ Admin approves an external event (set status to "approved")
 */
const approveExternalEvent = async (req, res) => {
  try {
    const event = await ExternalEvent.findByIdAndUpdate(
      req.params.id,
      { status: 'approved' },
      { new: true }
    );

    if (!event) {
      return res.status(404).json({ success: false, message: 'External event not found' });
    }

    res.json({
      success: true,
      message: 'External event approved successfully',
      event,
    });
  } catch (err) {
    console.error('Approve external event error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};




module.exports = {
  createEvent,
  updateEvent,
  deleteEvent,
  getAllEvents,
   activateEvent,
   deactivateEvent,
   approveExternalEvent,
};
