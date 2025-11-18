const FlightBooking = require('../models/flightBooking.model');
const HotelBooking = require('../models/hotelBooking.model');
const GuideBooking = require('../models/guideBooking.model');

/**
 * Helper to build a base filter with optional user, status and date range.
 */
function buildBaseFilter({ userId, status, from, to, dateField = 'createdAt' }) {
  const filter = {};

  if (userId) {
    filter.user = userId;
  }

  if (status) {
    filter.status = status;
  }

  if (from || to) {
    filter[dateField] = {};
    if (from) {
      filter[dateField].$gte = new Date(from);
    }
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      filter[dateField].$lte = end;
    }
  }

  return filter;
}

/**
 * GET /api/admin/travel/flights/bookings
 * Query: page?, limit?, userId?, status?, from?, to?
 */
exports.getFlightBookingsAdmin = async (req, res) => {
  try {
    const pageNum = parseInt(req.query.page || '1', 10);
    const limitNum = parseInt(req.query.limit || '20', 10);
    const skip = (pageNum - 1) * limitNum;

    const { userId, status, from, to } = req.query;

    const filter = buildBaseFilter({
      userId,
      status,
      from,
      to,
      dateField: 'createdAt',
    });

    const [total, bookings] = await Promise.all([
      FlightBooking.countDocuments(filter),
      FlightBooking.find(filter)
        .populate('user', 'fullName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
    ]);

    return res.json({
      success: true,
      total,
      page: pageNum,
      limit: limitNum,
      results: bookings.length,
      bookings,
    });
  } catch (error) {
    console.error('getFlightBookingsAdmin error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch flight bookings',
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/travel/hotels/bookings
 * Query: page?, limit?, userId?, status?, from?, to?, cityCode?
 */
exports.getHotelBookingsAdmin = async (req, res) => {
  try {
    const pageNum = parseInt(req.query.page || '1', 10);
    const limitNum = parseInt(req.query.limit || '20', 10);
    const skip = (pageNum - 1) * limitNum;

    const { userId, status, from, to, cityCode } = req.query;

    const filter = buildBaseFilter({
      userId,
      status,
      from,
      to,
      dateField: 'createdAt',
    });

    if (cityCode) {
      filter.cityCode = cityCode;
    }

    const [total, bookings] = await Promise.all([
      HotelBooking.countDocuments(filter),
      HotelBooking.find(filter)
        .populate('user', 'fullName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
    ]);

    return res.json({
      success: true,
      total,
      page: pageNum,
      limit: limitNum,
      results: bookings.length,
      bookings,
    });
  } catch (error) {
    console.error('getHotelBookingsAdmin error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch hotel bookings',
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/travel/tours/bookings
 * Query: page?, limit?, userId?, guideId?, status?, paymentStatus?, date?
 */
exports.getTourBookingsAdmin = async (req, res) => {
  try {
    const pageNum = parseInt(req.query.page || '1', 10);
    const limitNum = parseInt(req.query.limit || '20', 10);
    const skip = (pageNum - 1) * limitNum;

    const { userId, guideId, status, paymentStatus, date } = req.query;

    const filter = {};

    if (userId) {
      filter.user = userId;
    }
    if (guideId) {
      filter.guide = guideId;
    }
    if (status) {
      filter.status = status;
    }
    if (paymentStatus) {
      filter.paymentStatus = paymentStatus;
    }
    if (date) {
      // exact tour date as stored (YYYY-MM-DD)
      filter.date = date;
    }

    const [total, bookings] = await Promise.all([
      GuideBooking.countDocuments(filter),
      GuideBooking.find(filter)
        .populate('user', 'fullName email')
        .populate({
          path: 'guide',
          populate: { path: 'user', select: 'fullName email' },
        })
        .populate('package', 'title location')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
    ]);

    return res.json({
      success: true,
      total,
      page: pageNum,
      limit: limitNum,
      results: bookings.length,
      bookings,
    });
  } catch (error) {
    console.error('getTourBookingsAdmin error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch tour bookings',
      error: error.message,
    });
  }
};
