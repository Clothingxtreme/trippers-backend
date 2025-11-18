// routes/hotel.routes.js
const express = require("express");
const router = express.Router();

const {
  searchHotels,
  bookHotel,
  getMyHotelBookings,
} = require("../controllers/hotel.controller");

const { protect } = require("../middlewares/auth.middleware");

// You can make search public if you want, but keep protected for now like flights.
router.get("/search", protect, searchHotels);
router.post("/book", protect, bookHotel);
router.get("/my-bookings", protect, getMyHotelBookings);

module.exports = router;
