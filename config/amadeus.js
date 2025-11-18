// config/amadeus.js
const axios = require("axios");

const {
  AMADEUS_CLIENT_ID,
  AMADEUS_CLIENT_SECRET,
  AMADEUS_ENV,
} = process.env;

if (!AMADEUS_CLIENT_ID || !AMADEUS_CLIENT_SECRET) {
  console.warn(
    "⚠️ Amadeus credentials are not set. Please add AMADEUS_CLIENT_ID and AMADEUS_CLIENT_SECRET to your .env file."
  );
}

const AMADEUS_BASE_URL =
  AMADEUS_ENV === "production"
    ? "https://api.amadeus.com"
    : "https://test.api.amadeus.com";

let accessToken = null;
let tokenExpiresAt = null;

async function getAccessToken() {
  const now = Date.now();

  if (accessToken && tokenExpiresAt && now < tokenExpiresAt - 60_000) {
    // still valid with 60s buffer
    return accessToken;
  }

  const tokenUrl = `${AMADEUS_BASE_URL}/v1/security/oauth2/token`;

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: AMADEUS_CLIENT_ID || "",
    client_secret: AMADEUS_CLIENT_SECRET || "",
  });

  const response = await axios.post(tokenUrl, body.toString(), {
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
  });

  accessToken = response.data.access_token;
  const expiresIn = response.data.expires_in || 1800; // seconds
  tokenExpiresAt = Date.now() + expiresIn * 1000;

  return accessToken;
}

async function amadeusGet(path, params = {}) {
  const token = await getAccessToken();
  const url = `${AMADEUS_BASE_URL}${path}`;

  const res = await axios.get(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    params,
  });

  return res.data;
}

async function amadeusPost(path, data = {}) {
  const token = await getAccessToken();
  const url = `${AMADEUS_BASE_URL}${path}`;

  const res = await axios.post(
    url,
    data,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );

  return res.data;
}

module.exports = {
  amadeusGet,
  amadeusPost,
};
