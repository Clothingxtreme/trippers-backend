const express = require('express');
const router = express.Router();
const organizerCtrl = require('../controllers/organizer.controller');
const { protect, restrictTo } = require('../middlewares/auth.middleware');

router.post('/register', organizerCtrl.registerOrganizer);
router.post('/login', organizerCtrl.loginOrganizer);
router.patch('/approve/:id', protect, restrictTo('admin'), organizerCtrl.approveOrganizer);

module.exports = router;