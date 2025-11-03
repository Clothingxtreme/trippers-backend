const express = require('express');
const router = express.Router();
const {
  getWallet,
  deposit,
  getTransactions,
  initiateTopup
} = require('../controllers/wallet.controller');

const { protect, verifyToken } = require('../middlewares/auth.middleware');

router.get('/', protect, getWallet);
router.post('/deposit', protect, deposit);
router.get('/transactions', protect, getTransactions);
router.post("/topup/initiate", verifyToken, initiateTopup);

module.exports = router;
