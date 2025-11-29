// services/notification.service.js
const sendEmail = require("../utils/sendEmail");
const User = require("../models/user.model");

async function safeSendEmail({ to, subject, html }) {
  if (!to) {
    console.warn("⚠️ safeSendEmail called without 'to' address");
    return;
  }

  try {
    await sendEmail({ to, subject, html });
    console.log(`✅ Notification email sent to ${to} -> ${subject}`);
  } catch (error) {
    console.error("❌ Failed to send notification email:", error.message);
  }
}

/**
 * Wallet top-up success (Paystack webhook)
 */
exports.sendWalletTopupSuccessEmail = async ({ userId, amount, reference }) => {
  try {
    const user = await User.findById(userId).select("email fullName");
    if (!user || !user.email) return;

    const subject = "Your Trippers wallet has been funded";
    const html = `
      <p>Hi ${user.fullName || "there"},</p>
      <p>Your Trippers wallet has just been funded successfully.</p>
      <p><strong>Amount:</strong> ${amount}</p>
      <p><strong>Reference:</strong> ${reference}</p>
      <p>You can now use your balance to book events, flights or hotels.</p>
      <p>Warm regards,<br/>Trippers by Bidaymi AMA</p>
    `;

    await safeSendEmail({ to: user.email, subject, html });
  } catch (err) {
    console.error("❌ sendWalletTopupSuccessEmail error:", err.message);
  }
};

/**
 * Event booking success
 */
exports.sendEventBookingEmail = async ({ user, event, booking, amount }) => {
  try {
    if (!user?.email) return;

    const subject = "Your Trippers event booking is confirmed";
    const html = `
      <p>Hi ${user.fullName || "there"},</p>
      <p>Your event booking has been confirmed.</p>
      <p><strong>Event:</strong> ${event?.title || "Event"}</p>
      <p><strong>Location:</strong> ${event?.location || "N/A"}</p>
      <p><strong>Date:</strong> ${
        event?.date ? new Date(event.date).toDateString() : "N/A"
      }</p>
      <p><strong>Seats:</strong> ${booking?.seats || 1}</p>
      <p><strong>Amount Paid:</strong> ${amount}</p>
      <p>You can view this booking anytime from your dashboard.</p>
      <p>Thank you for using Trippers 🎉</p>
    `;

    await safeSendEmail({ to: user.email, subject, html });
  } catch (err) {
    console.error("❌ sendEventBookingEmail error:", err.message);
  }
};

/**
 * Flight booking success
 */
exports.sendFlightBookingEmail = async ({ user, flightBooking }) => {
  try {
    if (!user?.email) return;

    const subject = "Your flight booking is confirmed";
    const html = `
      <p>Hi ${user.fullName || "there"},</p>
      <p>Your flight booking has been confirmed.</p>
      <p><strong>Route:</strong> ${flightBooking.origin || "N/A"} → ${
      flightBooking.destination || "N/A"
    }</p>
      <p><strong>Departure:</strong> ${flightBooking.departureDate || "N/A"}</p>
      ${
        flightBooking.returnDate
          ? `<p><strong>Return:</strong> ${flightBooking.returnDate}</p>`
          : ""
      }
      <p><strong>Amount Paid:</strong> ${flightBooking.totalAmount} ${
      flightBooking.currency
    }</p>
      ${
        flightBooking.pnr
          ? `<p><strong>PNR:</strong> ${flightBooking.pnr}</p>`
          : ""
      }
      <p>You can see this booking anytime in your Trippers dashboard.</p>
      <p>Safe travels ✈️</p>
    `;

    await safeSendEmail({ to: user.email, subject, html });
  } catch (err) {
    console.error("❌ sendFlightBookingEmail error:", err.message);
  }
};

/**
 * Hotel booking success
 */
exports.sendHotelBookingEmail = async ({ user, hotelBooking }) => {
  try {
    if (!user?.email) return;

    const rawOrder = hotelBooking.rawOrder || {};
    const booking0 = Array.isArray(rawOrder.hotelBookings)
      ? rawOrder.hotelBookings[0]
      : rawOrder.hotelBookings || {};
    const offer = booking0?.hotelOffer || {};
    const hotel = booking0?.hotel || {};

    const hotelName =
      hotelBooking.hotelName || hotel.name || hotel.hotelName || "N/A";
    const city =
      hotelBooking.cityCode ||
      hotel.cityCode ||
      hotel.address?.cityName ||
      "N/A";

    const subject = "Your hotel booking is confirmed";
    const html = `
      <p>Hi ${user.fullName || "there"},</p>
      <p>Your hotel booking has been confirmed 🎉.</p>
      <p><strong>Hotel:</strong> ${hotelName}</p>
      <p><strong>City:</strong> ${city}</p>
      <p><strong>Check-in:</strong> ${
        hotelBooking.checkInDate || offer.checkInDate || "N/A"
      }</p>
      <p><strong>Check-out:</strong> ${
        hotelBooking.checkOutDate || offer.checkOutDate || "N/A"
      }</p>
      <p><strong>Guests:</strong> ${hotelBooking.guestsCount || 1}</p>
      <p><strong>Amount:</strong> ${hotelBooking.totalAmount} ${
      hotelBooking.currency
    }</p>
      <p>You can see this booking anytime in your Trippers dashboard.</p>
      <p>Enjoy your stay 🏨</p>
    `;

    console.log(
      `📧 Sending hotel booking email to ${user.email} for booking ${hotelBooking._id}`
    );
    await safeSendEmail({ to: user.email, subject, html });
  } catch (err) {
    console.error("❌ sendHotelBookingEmail error:", err.message);
  }
};


/**
 * Tour booking success (Personalized Tourism)
 */
exports.sendTourBookingEmail = async ({ user, guideProfile, pkg, booking }) => {
  try {
    if (!user?.email) return;

    const subject = "Your tour booking is confirmed";
    const html = `
      <p>Hi ${user.fullName || "there"},</p>
      <p>Your personalized tour has been booked successfully.</p>
      <p><strong>Guide:</strong> ${
        guideProfile?.userName ||
        guideProfile?.name ||
        user.fullName ||
        "Tour Guide"
      }</p>
      <p><strong>Location:</strong> ${
        pkg?.location || guideProfile?.location || "N/A"
      }</p>
      <p><strong>Package:</strong> ${pkg?.title || "Tour Package"}</p>
      <p><strong>Date:</strong> ${booking?.date || "N/A"}</p>
      <p><strong>Guests:</strong> ${booking?.guestsCount || 1}</p>
      <p><strong>Amount Paid:</strong> ${booking?.amountPaid} ${
      booking?.currency
    }</p>
      <p>Your payment is currently held in escrow and will be released after the tour is completed.</p>
      <p>Thank you for using Trippers 🌍</p>
    `;

    await safeSendEmail({ to: user.email, subject, html });
  } catch (err) {
    console.error("❌ sendTourBookingEmail error:", err.message);
  }
};

/**
 * Guide approval email
 */
exports.sendGuideApprovalEmail = async ({ user, guideProfile }) => {
  try {
    if (!user?.email) return;

    const subject = "Your Trippers tour guide profile has been approved";
    const html = `
      <p>Hi ${user.fullName || "there"},</p>
      <p>Good news! Your tour guide application on Trippers has been approved.</p>
      <p><strong>Location:</strong> ${guideProfile.location || "N/A"}</p>
      <p>You can now create up to 4 tour packages and start receiving bookings.</p>
      <p>Kindly keep your availability and communication professional to maintain a high rating.</p>
      <p>Welcome onboard 🎒</p>
    `;

    await safeSendEmail({ to: user.email, subject, html });
  } catch (err) {
    console.error("❌ sendGuideApprovalEmail error:", err.message);
  }
};

/**
 * Guide payout email (when escrow is released)
 */
exports.sendGuidePayoutEmail = async ({ guideUser, booking }) => {
  try {
    if (!guideUser?.email) return;

    const subject = "You have received a tour payout";
    const html = `
      <p>Hi ${guideUser.fullName || "there"},</p>
      <p>A tour booking has been completed and your payout has been credited to your Trippers wallet.</p>
      <p><strong>Booking ID:</strong> ${String(booking._id)}</p>
      <p><strong>Amount:</strong> ${booking.amountPaid} ${booking.currency}</p>
      <p><strong>Date of tour:</strong> ${booking.date || "N/A"}</p>
      <p>You can view this payout in your wallet transactions.</p>
      <p>Thank you for being a Trippers guide 🌍</p>
    `;

    await safeSendEmail({ to: guideUser.email, subject, html });
  } catch (err) {
    console.error("❌ sendGuidePayoutEmail error:", err.message);
  }
};

/**
 * Tour refund email (when escrow is refunded to user)
 */
exports.sendTourRefundEmail = async ({ user, booking }) => {
  try {
    if (!user?.email) return;

    const subject = "Your tour payment has been refunded";
    const html = `
      <p>Hi ${user.fullName || "there"},</p>
      <p>The payment for one of your tour bookings has been refunded to your Trippers wallet.</p>
      <p><strong>Booking ID:</strong> ${String(booking._id)}</p>
      <p><strong>Amount:</strong> ${booking.amountPaid} ${booking.currency}</p>
      <p><strong>Date of tour (initially booked):</strong> ${
        booking.date || "N/A"
      }</p>
      <p>You can now use your balance for other bookings on Trippers.</p>
      <p>We’re sorry for any inconvenience caused.</p>
    `;

    await safeSendEmail({ to: user.email, subject, html });
  } catch (err) {
    console.error("❌ sendTourRefundEmail error:", err.message);
  }
};
