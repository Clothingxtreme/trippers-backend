// routes/flight.routes.js
const express = require("express");
const router = express.Router();

const {
  searchFlights,
  bookFlight,
  getMyFlightBookings,
} = require("../controllers/flight.controller");

const { protect } = require("../middlewares/auth.middleware");

// You can make search public if you like, but let's keep it protected for now
router.get("/search", protect, searchFlights);
router.post("/book", protect, bookFlight);
router.get("/my-bookings", protect, getMyFlightBookings);

module.exports = router;
