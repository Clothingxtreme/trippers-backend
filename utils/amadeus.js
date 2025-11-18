// utils/amadeus.js
const axios = require("axios");

const AMADEUS_BASE_URL =
  process.env.AMADEUS_BASE_URL || "https://test.api.amadeus.com";

const clientId = process.env.AMADEUS_CLIENT_ID;
const clientSecret = process.env.AMADEUS_CLIENT_SECRET;

let tokenCache = {
  accessToken: null,
  expiresAt: 0,
};

async function getAccessToken() {
  if (!clientId || !clientSecret) {
    throw new Error(
      "Amadeus credentials not configured. Set AMADEUS_CLIENT_ID and AMADEUS_CLIENT_SECRET in .env"
    );
  }

  const now = Date.now();
  // keep 30s safety margin
  if (tokenCache.accessToken && tokenCache.expiresAt > now + 30_000) {
    return tokenCache.accessToken;
  }

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: clientId,
    client_secret: clientSecret,
  });

  const res = await axios.post(
    `${AMADEUS_BASE_URL}/v1/security/oauth2/token`,
    body.toString(),
    {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
    }
  );

  const { access_token, expires_in } = res.data;

  tokenCache.accessToken = access_token;
  tokenCache.expiresAt = now + (expires_in || 1800) * 1000;

  return access_token;
}

async function amadeusGet(path, params = {}) {
  const token = await getAccessToken();

  const res = await axios.get(`${AMADEUS_BASE_URL}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    params,
  });

  return res.data;
}

async function amadeusPost(path, body = {}) {
  const token = await getAccessToken();

  const res = await axios.post(`${AMADEUS_BASE_URL}${path}`, body, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  return res.data;
}

module.exports = {
  getAccessToken,
  amadeusGet,
  amadeusPost,
};
