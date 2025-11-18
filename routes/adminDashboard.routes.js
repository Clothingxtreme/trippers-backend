// routes/adminDashboard.routes.js
const express = require("express");
const router = express.Router();
const { getAdminDashboardStats } = require("../controllers/adminDashboard.controller");
const { protect, restrictTo } = require("../middlewares/auth.middleware");

// Admin-only
router.use(protect, restrictTo("admin"));

router.get("/", getAdminDashboardStats);

module.exports = router;
