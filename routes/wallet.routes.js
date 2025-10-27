const express = require('express');
const router = express.Router();
const {
  getWallet,
  deposit,
  getTransactions
} = require('../controllers/wallet.controller');

const { protect } = require('../middlewares/auth.middleware');

router.get('/', protect, getWallet);
router.post('/deposit', protect, deposit);
router.get('/transactions', protect, getTransactions);

module.exports = router;
