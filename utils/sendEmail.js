// utils/sendEmail.js
const nodemailer = require('nodemailer');

let transporter;

/**
 * Lazily create (and reuse) a single transporter instance.
 */
function getTransporter() {
  if (transporter) return transporter;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: false, // STARTTLS (upgrade) – we already allow self-signed via tls below
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    tls: {
      rejectUnauthorized: false, // prevent SSL self-signed errors
    },
  });

  return transporter;
}

/**
 * sendEmail
 *
 * Usage:
 *   const result = await sendEmail({ to, subject, html })
 *
 * Returns:
 *   { success: true } on success
 *   { success: false, error: 'message' } on failure
 *
 * IMPORTANT:
 *   - It does NOT throw — so your controllers won't crash with 500
 *   - They can choose to check result.success if they care.
 */
const sendEmail = async ({ to, subject, html }) => {
  try {
    if (!to || !subject || !html) {
      console.warn('⚠️ sendEmail called with missing fields:', { to, subject });
      return { success: false, error: 'Missing email fields' };
    }

    const transporter = getTransporter();

    const mailOptions = {
      from: `"Trippers" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    };

    console.log('📨 Sending email to:', to);
    await transporter.sendMail(mailOptions);
    console.log('✅ Email sent successfully to:', to);

    return { success: true };
  } catch (error) {
    console.error('❌ Email sending error:', error.message);
    // DO NOT throw – just report failure
    return { success: false, error: error.message };
  }
};

module.exports = sendEmail;
