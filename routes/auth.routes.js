const express = require('express');
const router = express.Router();
const { signup, login, verifyEmail, verify2FA, enable2FA, disable2FA, forgotPassword, resetPassword, logoutUser } = require('../controllers/auth.controller');
const { protect: authMiddleware } = require('../middlewares/auth.middleware');

router.post('/signup', signup);
router.post('/login', login);
router.get('/verify/:token', verifyEmail);
router.post('/verify-2fa', verify2FA);
router.put('/enable-2fa', authMiddleware, enable2FA);
router.put('/disable-2fa', authMiddleware, disable2FA);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password/:token', resetPassword);
router.post('/logout', authMiddleware, logoutUser);

module.exports = router;
