const express = require('express');
const router = express.Router();
const { getMe, updateProfile } = require('../controllers/user.controller');
const { protect } = require('../middlewares/auth.middleware');

router.get('/me', protect, getMe);
router.patch('/update-profile', protect, updateProfile);

module.exports = router;
