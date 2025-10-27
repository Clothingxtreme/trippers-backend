const nodemailer = require('nodemailer');

const sendEmail = async ({ to, subject, html }) => {
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT),
      secure: false, // true if port 465
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      tls: {
        rejectUnauthorized: false, // prevent SSL self‑signed errors
      },
    });

    const mailOptions = {
      from: `"Trippers" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    };

    console.log("📨 Sending email to:", to);
    await transporter.sendMail(mailOptions);
    console.log("✅ Email sent successfully to:", to);
  } catch (error) {
    console.error("❌ Email sending error:", error.message);
    throw new Error(error.message);
  }
};

module.exports = sendEmail;
