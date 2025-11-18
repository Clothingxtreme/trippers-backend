// routes/adminTransaction.routes.js
const express = require("express");
const router = express.Router();
const {
  getAllTransactions,
  getUserTransactionsAdmin,
} = require("../controllers/adminTransaction.controller");
const { protect, restrictTo } = require("../middlewares/auth.middleware");

// admin-only
router.use(protect, restrictTo("admin"));

router.get("/", getAllTransactions);
router.get("/user/:userId", getUserTransactionsAdmin);

module.exports = router;
