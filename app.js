const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const dotenv = require('dotenv');
const path = require('path');

const app = express();
const authRoutes = require('./routes/auth.routes');
const eventRoutes = require('./routes/event.routes');
const bookingRoutes = require('./routes/booking.routes');
const walletRoutes = require('./routes/wallet.routes');
const adminRoutes = require('./routes/admin.routes');
const adminEventRoutes = require('./routes/adminEvent.routes');
const userRoutes = require('./routes/user.routes');
const organizerRoutes = require('./routes/organizer.routes');
const externalEventRoutes = require('./routes/externalEvent.routes');
const webhookRoutes = require('./routes/webhook.routes');
const flightRoutes = require("./routes/flight.routes");
const hotelRoutes = require("./routes/hotel.routes");
const guideRoutes = require("./routes/guide.routes");
const adminGuideRoutes = require("./routes/guideAdmin.routes");
const adminTravelRoutes = require('./routes/adminTravel.routes');
const adminTransactionRoutes = require("./routes/adminTransaction.routes");
const adminBookingRoutes = require("./routes/adminBooking.routes");
const adminDashboardRoutes = require("./routes/adminDashboard.routes");
const userDashboardRoutes = require("./routes/userDashboard.routes");
const eventReviewRoutes = require("./routes/eventReview.routes");
const vendorRoutes = require("./routes/vendor.routes");
const guideAvailabilityRoutes = require("./routes/guideAvailability.routes");






dotenv.config();

app.use(express.json());
app.use(cors());
app.use(morgan('dev'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/admin/events', adminEventRoutes);
app.use('/api/users', userRoutes);
app.use('/api/organizers', organizerRoutes);
app.use('/api/external-events', externalEventRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use("/api/flights", flightRoutes);
app.use("/api/hotels", hotelRoutes);
app.use("/api/guides", guideRoutes);
app.use("/api/admin/guides", adminGuideRoutes);
app.use('/api/admin/travel', adminTravelRoutes);
app.use("/api/admin/transactions", adminTransactionRoutes);
app.use("/api/admin/bookings", adminBookingRoutes);
app.use("/api/admin/dashboard", adminDashboardRoutes); 
app.use("/api/dashboard", userDashboardRoutes);
app.use("/api/event-reviews", eventReviewRoutes);
app.use("/api/vendor", vendorRoutes);
app.use("/api/guides", guideAvailabilityRoutes);





app.get('/', (req, res) => {
  res.send('Trippers Backend API');
});

module.exports = app;
