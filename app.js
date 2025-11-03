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



app.get('/', (req, res) => {
  res.send('Trippers Backend API');
});

module.exports = app;
