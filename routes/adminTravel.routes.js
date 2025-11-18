const express = require('express');
const router = express.Router();
const {
  getFlightBookingsAdmin,
  getHotelBookingsAdmin,
  getTourBookingsAdmin,
} = require('../controllers/adminTravel.controller');
const { protect, restrictTo } = require('../middlewares/auth.middleware');

// All travel admin routes are protected + admin-only
router.use(protect, restrictTo('admin'));

router.get('/flights/bookings', getFlightBookingsAdmin);
router.get('/hotels/bookings', getHotelBookingsAdmin);
router.get('/tours/bookings', getTourBookingsAdmin);

module.exports = router;
