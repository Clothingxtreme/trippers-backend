const express = require('express');
const router = express.Router();
const { createBooking, getUserBookings } = require('../controllers/booking.controller');
const { protect, restrictTo } = require('../middlewares/auth.middleware');

router.post('/', protect, restrictTo('user', 'vendor'), createBooking);
router.get('/my-bookings', protect, restrictTo('user', 'vendor'), getUserBookings);

module.exports = router;
