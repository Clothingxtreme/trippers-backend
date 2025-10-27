const Organizer = require('../models/organizer.model');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Register new organizer
exports.registerOrganizer = async (req, res) => {
  try {
    const { fullName, email, password, companyName, phone, documentUrl, payoutAccount } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);

    const organizer = new Organizer({
      fullName, email, password: hashedPassword, companyName, phone, documentUrl, payoutAccount
    });

    await organizer.save();
    res.status(201).json({ message: 'Organizer registered, pending approval.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Organizer login
exports.loginOrganizer = async (req, res) => {
  try {
    const { email, password } = req.body;
    const organizer = await Organizer.findOne({ email });
    if (!organizer) return res.status(404).json({ message: 'Organizer not found.' });

    const isMatch = await bcrypt.compare(password, organizer.password);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials.' });

    const token = jwt.sign({ id: organizer._id, role: 'organizer' }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, organizer });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Admin approves organizer
exports.approveOrganizer = async (req, res) => {
  try {
    const organizer = await Organizer.findByIdAndUpdate(req.params.id, { status: 'approved' }, { new: true });
    if (!organizer) return res.status(404).json({ message: 'Organizer not found.' });

    res.json({ message: 'Organizer approved', organizer });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};