const express = require('express');
const router = express.Router();

const { protect, restrictTo } = require('../middlewares/auth.middleware');
const adminCtrl = require('../controllers/adminEvent.controller'); // ✅ Clean

// 🔐 admin-only endpoints
router.post('/', protect, restrictTo('admin'), adminCtrl.createEvent);
router.put('/:id', protect, restrictTo('admin'), adminCtrl.updateEvent);
router.delete('/:id', protect, restrictTo('admin'), adminCtrl.deleteEvent);
router.get('/', protect, restrictTo('admin'), adminCtrl.getAllEvents);
router.patch('/:id/activate', protect, restrictTo('admin'), adminCtrl.activateEvent);
router.patch('/:id/deactivate', protect, restrictTo('admin'), adminCtrl.deactivateEvent);

// ✅ FIXED: Use same controller name as the rest
router.patch('/external-events/approve/:id', protect, restrictTo('admin'), adminCtrl.approveExternalEvent);

module.exports = router;
