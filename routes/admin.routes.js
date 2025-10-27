const express = require('express');
const router = express.Router();
const {
  getAllWallets,
  getUserWalletAndTransactions,
  creditUser,
  debitUser,
  editUserBalance,
  getAllTransactions,
} = require('../controllers/admin.controller');

const { protect, restrictTo } = require('../middlewares/auth.middleware');

// All routes require admin
router.use(protect, restrictTo('admin'));

router.get('/wallets', getAllWallets);
router.get('/wallets/:userId', getUserWalletAndTransactions);
router.post('/wallets/credit', creditUser);
router.post('/wallets/debit', debitUser);
router.put('/wallets/edit', editUserBalance);
router.get('/transactions', getAllTransactions);

module.exports = router;
