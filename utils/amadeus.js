// utils/amadeus.js
const axios = require("axios");

const {
  AMADEUS_CLIENT_ID,
  AMADEUS_CLIENT_SECRET,
  AMADEUS_ENV,
  AMADEUS_BASE_URL,
} = process.env;

if (!AMADEUS_CLIENT_ID || !AMADEUS_CLIENT_SECRET) {
  console.warn(
    "⚠️ Amadeus credentials are not set. Please add AMADEUS_CLIENT_ID and AMADEUS_CLIENT_SECRET to your .env file."
  );
}

// Prefer explicit AMADEUS_BASE_URL, otherwise pick by env
const BASE_URL =
  AMADEUS_BASE_URL ||
  (AMADEUS_ENV === "production"
    ? "https://api.amadeus.com"
    : "https://test.api.amadeus.com");

let tokenCache = {
  accessToken: null,
  expiresAt: 0,
};

function resetAmadeusToken() {
  tokenCache.accessToken = null;
  tokenCache.expiresAt = 0;
}

/**
 * Get a valid OAuth2 token for Amadeus.
 * It caches the token until ~60s before expiry.
 */
async function getAccessToken(forceRefresh = false) {
  const now = Date.now();
  if (
    !forceRefresh &&
    tokenCache.accessToken &&
    tokenCache.expiresAt - 60_000 > now
  ) {
    return tokenCache.accessToken;
  }

  try {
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
    console.log("🔐 AMADEUS_BASE_URL:", AMADEUS_BASE_URL);
    console.log("🔐 AMADEUS hotel access token:", access_token);
    if (!access_token) {
      throw new Error(
        "Amadeus token response did not contain access_token: " +
          JSON.stringify(res.data)
      );
    }

    tokenCache.accessToken = access_token;
    tokenCache.expiresAt = Date.now() + (expires_in || 1800) * 1000;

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

async function amadeusGet(path, params = {}, options = {}) {
  const token = await getAccessToken(options.forceRefreshToken);

  try {
    const res = await axios.get(`${BASE_URL}${path}`, {
      params,
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return res.data;
  } catch (error) {
    // If token invalid/expired, reset and retry ONCE
    if (error.response?.status === 401 && !options._retried) {
      console.warn("⚠️ Amadeus GET 401 — retrying once with fresh token");
      resetAmadeusToken();
      return amadeusGet(path, params, { ...options, _retried: true });
    }

    console.error(
      "❌ Amadeus GET error:",
      error.response?.data || error.message
    );
    throw error.response?.data || error;
  }
}

async function amadeusPost(path, data = {}, options = {}) {
  const token = await getAccessToken(options.forceRefreshToken);

  try {
    const res = await axios.post(`${BASE_URL}${path}`, data, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    return res.data;
  } catch (error) {
    if (error.response?.status === 401 && !options._retried) {
      console.warn("⚠️ Amadeus POST 401 — retrying once with fresh token");
      resetAmadeusToken();
      return amadeusPost(path, data, { ...options, _retried: true });
    }

    console.error(
      "❌ Amadeus POST error:",
      error.response?.data || error.message
    );
    throw error.response?.data || error;
  }
}

module.exports = {
  getAccessToken,
  amadeusGet,
  amadeusPost,
  resetAmadeusToken,
};
