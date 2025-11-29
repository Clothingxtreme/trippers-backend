// utils/amadeus.js
const axios = require("axios");

const {
  AMADEUS_CLIENT_ID,
  AMADEUS_CLIENT_SECRET,
  AMADEUS_ENV,
  AMADEUS_BASE_URL,
} = process.env;

const BASE_URL = AMADEUS_BASE_URL || "https://test.api.amadeus.com";

if (!AMADEUS_CLIENT_ID || !AMADEUS_CLIENT_SECRET) {
  console.warn(
    "⚠️ Amadeus credentials are not set. Please add AMADEUS_CLIENT_ID and AMADEUS_CLIENT_SECRET to your .env file."
  );
}

// Simple in-memory token cache
const tokenCache = {
  accessToken: null,
  expiresAt: 0,
};

function resetAmadeusToken() {
  tokenCache.accessToken = null;
  tokenCache.expiresAt = 0;
}

/**
 * Get (and cache) an Amadeus access token.
 */
async function getAccessToken(forceRefresh = false) {
  try {
    const now = Date.now();

    // reuse token if still valid and not forcing refresh
    if (
      !forceRefresh &&
      tokenCache.accessToken &&
      tokenCache.expiresAt > now + 30_000
    ) {
      return tokenCache.accessToken;
    }

    console.log("🔐 AMADEUS_BASE_URL:", BASE_URL);

    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: AMADEUS_CLIENT_ID,
      client_secret: AMADEUS_CLIENT_SECRET,
    });

    const res = await axios.post(
      `${BASE_URL}/v1/security/oauth2/token`,
      body.toString(),
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );

    const { access_token, expires_in } = res.data || {};

    if (!access_token) {
      throw new Error(
        "Amadeus token response did not contain access_token: " +
          JSON.stringify(res.data)
      );
    }

    tokenCache.accessToken = access_token;
    tokenCache.expiresAt = now + (expires_in || 1800) * 1000;

    console.log(
      `✅ Amadeus access token fetched. Expires in ${expires_in} seconds.`
    );

    return access_token;
  } catch (error) {
    console.error(
      "❌ Failed to fetch Amadeus access token:",
      error.response?.data || error.message
    );
    throw new Error(
      error.response?.data?.error_description ||
        error.response?.data?.error ||
        error.message ||
        "Failed to fetch Amadeus access token"
    );
  }
}

/**
 * Generic Amadeus GET helper
 */
async function amadeusGet(path, params = {}, options = {}) {
  try {
    const token = await getAccessToken();
    const url = path.startsWith("http") ? path : `${BASE_URL}${path}`;

    const res = await axios.get(url, {
      ...options,
      params,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        ...(options.headers || {}),
      },
    });

    return res.data;
  } catch (error) {
    const body = error.response?.data;

    console.error("❌ Amadeus GET error:", body || error.message);

    // bubble up provider error object if present
    throw body || error;
  }
}

/**
 * Generic Amadeus POST helper
 */
async function amadeusPost(path, data = {}, options = {}) {
  try {
    const token = await getAccessToken();
    const url = path.startsWith("http") ? path : `${BASE_URL}${path}`;

    const res = await axios.post(url, data, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(options.headers || {}),
      },
    });

    return res.data;
  } catch (error) {
    const body = error.response?.data;

    console.error("❌ Amadeus POST error:", body || error.message);

    // bubble up provider error object if present
    throw body || error;
  }
}

module.exports = {
  getAccessToken,
  amadeusGet,
  amadeusPost,
  resetAmadeusToken,
};
