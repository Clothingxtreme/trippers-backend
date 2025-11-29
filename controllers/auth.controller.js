const User = require('../models/user.model');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const generateToken = require('../utils/generateToken');
const sendEmail = require('../utils/sendEmail');

// SIGNUP — user email verification setup
exports.signup = async (req, res) => {
  let { fullName, email, password, role } = req.body;

  try {
    // basic hygiene
    fullName = String(fullName || '').trim();
    email = String(email || '').trim().toLowerCase();
    role = ['user','vendor','admin'].includes(role) ? role : 'user';

    if (!fullName || !email || !password) {
      return res.status(400).json({ message: 'fullName, email and password are required' });
    }

    const userExists = await User.findOne({ email });
    if (userExists) return res.status(400).json({ message: 'User already exists' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const verificationToken = crypto.randomBytes(32).toString('hex');

    const user = await User.create({
      fullName,
      email,
      password: hashedPassword,
      role,
      verificationToken,
      isVerified: false,
    });

    const clientVerifyUrl = `${process.env.BASE_URL}/api/auth/verify/${verificationToken}`; // ✅ backend link

const html = `
  <p>Hi ${fullName},</p>
  <p>Thanks for signing up! Please click the link below to verify your email:</p>
  <a href="${clientVerifyUrl}">${clientVerifyUrl}</a>
`;

    try {
      await sendEmail({ to: email, subject: 'Verify your email', html });
      return res.status(201).json({ message: 'User created. Please check your email to verify your account.' });
    } catch (mailErr) {
      // email failed but account exists; let client know they can request a new link
      return res.status(201).json({
        message: 'User created, but verification email could not be sent. Use /api/auth/resend-verification to get a new link.',
        error: mailErr.message,
      });
    }

  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};


// VERIFY EMAIL
exports.verifyEmail = async (req, res) => {
  try {
    const { token } = req.params;

    const user = await User.findOne({ verificationToken: token });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired verification link' });
    }

    user.isVerified = true;
    user.verificationToken = undefined;
    await user.save();

    return res.redirect(`${process.env.CLIENT_URL || "http://localhost:3000"}/verify-success`);
  } catch (err) {
    return res.status(500).json({ message: 'Something went wrong.' });
  }
};

// LOGIN — with hashed OTP if 2FA enabled
exports.login = async (req, res) => {
  const { email, password } = req.body;
  try {
    // Fetch user once
    let user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: 'Invalid email or password' });

    // Check if email is verified
    if (!user.isVerified) {
      return res.status(403).json({ message: 'Please verify your email before logging in.' });
    }

    // Compare password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid email or password' });

    // If 2FA is enabled
    if (user.is2FAEnabled) {
      const code = Math.floor(100000 + Math.random() * 900000); // 6-digit OTP
      const expires = new Date(Date.now() + 3 * 60 * 1000); // expires in 3 mins

      const hashedCode = await bcrypt.hash(code.toString(), 10);
      user.twoFACode = hashedCode;

      user.twoFACodeExpires = expires;
      await user.save();

      console.log("Sending OTP to:", user.email);

      await sendEmail({
        to: user.email, // Defined
        subject: 'Your 2FA Login Code',
        html: `<p>Your login code is: <b>${code}</b></p><p>This code will expire in 3 minutes.</p>`
      });

      return res.status(206).json({
        message: '2FA code sent to your email. Please verify to complete login.',
        requires2FA: true,
        userId: user._id
      });
    }

    // If 2FA not enabled
    res.status(200).json({
      message: 'Login successful',
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
      token: generateToken(user),
    });
  } catch (err) {
    console.error("Login error:", err.message);
    res.status(500).json({ message: err.message });
  }
};


// VERIFY 2FA — checks hash instead of raw OTP
exports.verify2FA = async (req, res) => {

  
  const { userId, code } = req.body;

  const user = await User.findById(userId);
  if (!user) return res.status(404).json({ message: 'User not found' });

  if (!user.is2FAEnabled || !user.twoFACode || !user.twoFACodeExpires) {
    return res.status(400).json({ message: '2FA is not enabled or code missing' });
  }

  const isValid = await bcrypt.compare(code, user.twoFACode);
  if (!isValid) {
    return res.status(400).json({ message: 'Invalid 2FA code' });
  }

  if (new Date() > user.twoFACodeExpires) {
    return res.status(400).json({ message: '2FA code expired' });
  }

  // Clear old OTP fields
  user.twoFACode = null;
  user.twoFACodeExpires = null;
  await user.save();

  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

  res.status(200).json({
    message: '2FA verification successful.',
    user: {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
    },
    token,
  });
};

// ENABLE 2FA
exports.enable2FA = async (req, res) => {
  const userId = req.user.id;
  const user = await User.findById(userId);
  if (!user) return res.status(404).json({ message: 'User not found' });

  user.is2FAEnabled = true;
  await user.save();

  res.status(200).json({ message: '2FA has been enabled' });
};

// DISABLE 2FA
exports.disable2FA = async (req, res) => {
  const userId = req.user.id;
  const user = await User.findById(userId);
  if (!user) return res.status(404).json({ message: 'User not found' });

  user.is2FAEnabled = false;
  user.twoFACode = null;
  user.twoFACodeExpires = null;
  await user.save();

  res.status(200).json({ message: '2FA has been disabled' });
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });

    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Generate plain token & hash it
    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
    await user.save();

    const resetLink = `${process.env.CLIENT_URL}/reset-password/${resetToken}`;

    await sendEmail({
      to: user.email,
      subject: 'Password Reset Request',
      html: `
        <p>Hello ${user.fullname || 'there'},</p>
        <p>You requested to reset your password. Click the link below:</p>
        <a href="${resetLink}" style="color: blue;">Reset Password</a>
        <p>This link expires in 10 minutes.</p>
      `
    });

    res.json({ message: 'Reset link sent to email' });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password, confirmPassword } = req.body;

    // basic validation
    if (!password || password.length < 6) {
      return res
        .status(400)
        .json({ message: 'Password must be at least 6 characters' });
    }

    if (confirmPassword && password !== confirmPassword) {
      return res
        .status(400)
        .json({ message: 'Passwords do not match' });
    }

    const hashedToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired token' });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt); // 👈 use `password`

    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;

    await user.save();

    return res.json({ message: 'Password reset successful' });
  } catch (err) {
    console.error('Reset password error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};


exports.logoutUser = async (req, res) => {
  // Optionally: Add token to blacklist if you’re using Redis or DB
  return res.status(200).json({ message: 'Logged out successfully' });
};