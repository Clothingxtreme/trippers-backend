const express = require('express');
const router = express.Router();
const { createBooking, createGuestBooking, getUserBookings, cancelBooking } = require('../controllers/booking.controller');
const { protect, restrictTo } = require('../middlewares/auth.middleware');

router.post('/guest', createGuestBooking);
router.post('/', protect, restrictTo('user', 'vendor'), createBooking);
router.get('/my-bookings', protect, restrictTo('user', 'vendor'), getUserBookings);
router.patch("/:id/cancel", protect, cancelBooking);

module.exports = router;
