const express = require('express');
const router = express.Router();
const eventCtrl = require('../controllers/event.controller');

const {
  createEvent,
  getEvents,
  getEventById,
  updateEvent,
  deleteEvent,
} = require('../controllers/event.controller');

const { protect, restrictTo } = require('../middlewares/auth.middleware');

router.get('/', getEvents);
router.get('/public', eventCtrl.getPublicEvents);
router.get('/:id', getEventById);
router.post('/', protect, restrictTo('vendor', 'admin'), createEvent);
router.put('/:id', protect, restrictTo('vendor', 'admin'), updateEvent);
router.delete('/:id', protect, restrictTo('vendor', 'admin'), deleteEvent);


module.exports = router;
