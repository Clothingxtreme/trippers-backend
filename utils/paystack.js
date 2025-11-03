require('dotenv').config();
const axios = require("axios");

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY;
console.log("[DEBUG] Paystack key used:", PAYSTACK_SECRET_KEY);

const PAYSTACK_BASE_URL = "https://api.paystack.co";

exports.initializeTransaction = async ({ amount, email, reference, callback_url }) => {
  const config = {
    headers: {
      Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
  };

  const payload = {
    amount,
    email,
    reference,
    callback_url,
  };

  const response = await axios.post(`${PAYSTACK_BASE_URL}/transaction/initialize`, payload, config);
  return response.data;
};
