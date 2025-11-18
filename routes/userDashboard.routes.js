// routes/userDashboard.routes.js
const express = require("express");
const router = express.Router();
const { getUserDashboard } = require("../controllers/userDashboard.controller");
const { protect, restrictTo } = require("../middlewares/auth.middleware");

// Logged-in normal user / vendor
router.get("/", protect, restrictTo("user", "vendor"), getUserDashboard);

module.exports = router;
