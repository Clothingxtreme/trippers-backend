const express = require("express");
const router = express.Router();
const { handlePaystackWebhook } = require("../controllers/webhook.controller");

router.post(
  "/paystack",
  express.json({ verify: (req, res, buf) => { req.rawBody = buf; } }),
  handlePaystackWebhook
);

module.exports = router;
