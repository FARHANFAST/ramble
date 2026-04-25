require("dotenv").config();

const http = require("http");
const { ObjectId } = require("mongodb");
const { analyzeItinerary } = require("./analysis");
const { signupUser, loginUser, getUserFromToken } = require("./auth");
const { getTripsCollection } = require("./db");
const {
  listCommunityThreads,
  listCommunityMessages,
  createCommunityThread,
  createCommunityMessage,
} = require("./community");
const { searchHotels } = require("./stays");
const {
  searchPakistanDestinations,
  reverseGeocodePakistanLocation,
} = require("./weather");
const { fetchRoutePreview } = require("./route");
const { generateItineraryPlan } = require("./itinerary-generate");

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  });
  res.end(JSON.stringify(payload));
}

function getBearerToken(req) {
  const header = String(req.headers.authorization || "");
  if (!header.startsWith("Bearer ")) {
    return "";
  }
  return header.slice("Bearer ".length).trim();
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const rateBuckets = new Map();

function getClientIp(req) {
  const xf = req.headers["x-forwarded-for"];
  if (typeof xf === "string" && xf.length) {
    return xf.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

/**
 * @returns {number} Seconds until reset, or 0 if under limit.
 */
function rateLimitExceeded(req, bucketName, maxPerWindow) {
  const ip = getClientIp(req);
  const key = `${bucketName}:${ip}`;
  const now = Date.now();
  let bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };
    rateBuckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > maxPerWindow) {
    return Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  }
  return 0;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.on("data", (chunk) => {
      body += chunk;
    });

    req.on("end", () => {
      if (!body) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(new Error("Invalid JSON payload."));
      }
    });

    req.on("error", reject);
  });
}

function isDatabaseConnectivityError(error) {
  const message = String(error?.message || "");
  return (
    message.includes("querySrv ESERVFAIL") ||
    message.includes("ENOTFOUND") ||
    message.includes("EAI_AGAIN") ||
    message.includes("ECONNREFUSED") ||
    message.includes("MongoNetworkError") ||
    message.includes("Server selection timed out") ||
    message.includes("getaddrinfo") ||
    message.includes("_mongodb._tcp")
  );
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    sendJson(res, 204, {});
    return;
  }

  if (req.method === "GET" && req.url === "/health") {
    sendJson(res, 200, {
      service: "ramble-backend",
      status: "ok",
    });
    return;
  }

  if (req.method === "POST" && req.url === "/auth/signup") {
    try {
      const payload = await readJsonBody(req);
      const result = await signupUser(payload);
      sendJson(res, 201, result);
      return;
    } catch (error) {
      if (isDatabaseConnectivityError(error)) {
        sendJson(res, 503, {
          error: "SERVICE_UNAVAILABLE",
          message:
            "Ramble cannot reach the database right now. Check your internet/DNS settings or switch the Atlas URI to the non-SRV format, then retry.",
        });
        return;
      }
      sendJson(res, 400, {
        error: "SIGNUP_FAILED",
        message: error.message || "Unable to create account.",
      });
      return;
    }
  }

  if (req.method === "POST" && req.url === "/auth/login") {
    try {
      const payload = await readJsonBody(req);
      const result = await loginUser(payload);
      sendJson(res, 200, result);
      return;
    } catch (error) {
      if (isDatabaseConnectivityError(error)) {
        sendJson(res, 503, {
          error: "SERVICE_UNAVAILABLE",
          message:
            "Ramble cannot reach the database right now. Check your internet/DNS settings or switch the Atlas URI to the non-SRV format, then retry.",
        });
        return;
      }
      sendJson(res, 401, {
        error: "LOGIN_FAILED",
        message: error.message || "Unable to sign in.",
      });
      return;
    }
  }

  if (req.method === "GET" && req.url === "/auth/me") {
    const token = getBearerToken(req);
    const user = await getUserFromToken(token);

    if (!user) {
      sendJson(res, 401, {
        error: "UNAUTHORIZED",
        message: "Authentication required.",
      });
      return;
    }

    sendJson(res, 200, { user });
    return;
  }

  if (req.method === "POST" && req.url === "/community/threads") {
    try {
      const token = getBearerToken(req);
      const user = await getUserFromToken(token);

      if (!user) {
        sendJson(res, 401, {
          error: "UNAUTHORIZED",
          message: "Sign in before creating a thread.",
        });
        return;
      }

      const payload = await readJsonBody(req);
      const result = await createCommunityThread({
        ...payload,
        user,
      });
      sendJson(res, 201, result);
      return;
    } catch (error) {
      sendJson(res, 400, {
        error: "CREATE_THREAD_FAILED",
        message: error.message || "Unable to create thread.",
      });
      return;
    }
  }

  if (req.method === "GET" && /^\/community\/threads\/[^/]+\/messages$/.test(req.url)) {
    try {
      const requestUrl = new URL(req.url, "http://localhost");
      const pathParts = requestUrl.pathname.split("/");
      const threadId = pathParts[3];
      const result = await listCommunityMessages(threadId);
      sendJson(res, 200, result);
      return;
    } catch (error) {
      sendJson(res, 400, {
        error: "COMMUNITY_MESSAGES_FAILED",
        message: error.message || "Unable to load messages.",
      });
      return;
    }
  }

  if (req.method === "POST" && /^\/community\/threads\/[^/]+\/messages$/.test(req.url)) {
    try {
      const token = getBearerToken(req);
      const user = await getUserFromToken(token);

      if (!user) {
        sendJson(res, 401, {
          error: "UNAUTHORIZED",
          message: "Sign in before posting a message.",
        });
        return;
      }

      const requestUrl = new URL(req.url, "http://localhost");
      const pathParts = requestUrl.pathname.split("/");
      const threadId = pathParts[3];
      const payload = await readJsonBody(req);
      const message = await createCommunityMessage(threadId, {
        ...payload,
        user,
      });
      sendJson(res, 201, { message });
      return;
    } catch (error) {
      sendJson(res, 400, {
        error: "CREATE_MESSAGE_FAILED",
        message: error.message || "Unable to post message.",
      });
      return;
    }
  }

  if (req.method === "GET" && req.url.startsWith("/community/threads")) {
    try {
      const requestUrl = new URL(req.url, "http://localhost");
      const threads = await listCommunityThreads({
        search: requestUrl.searchParams.get("search") || "",
        category: requestUrl.searchParams.get("category") || "all",
      });
      sendJson(res, 200, { threads });
      return;
    } catch (error) {
      sendJson(res, 400, {
        error: "COMMUNITY_THREADS_FAILED",
        message: error.message || "Unable to load community threads.",
      });
      return;
    }
  }

  if (req.method === "GET" && req.url.startsWith("/locations/suggest")) {
    const retryAfter = rateLimitExceeded(req, "locations-suggest", 120);
    if (retryAfter) {
      sendJson(res, 429, {
        error: "RATE_LIMITED",
        message: "Too many location suggestions. Try again shortly.",
        retryAfterSec: retryAfter,
      });
      return;
    }
    try {
      const requestUrl = new URL(req.url, "http://localhost");
      const query = requestUrl.searchParams.get("q") || "";
      const region = requestUrl.searchParams.get("region") || "";
      const suggestions = await searchPakistanDestinations(query, region);

      sendJson(res, 200, {
        suggestions,
      });
      return;
    } catch (error) {
      sendJson(res, 400, {
        error: "LOCATION_LOOKUP_FAILED",
        message: error.message || "Unable to load destination suggestions.",
      });
      return;
    }
  }

  if (req.method === "GET" && req.url.startsWith("/stays/search")) {
    const retryAfter = rateLimitExceeded(req, "stays-search", 90);
    if (retryAfter) {
      sendJson(res, 429, {
        error: "RATE_LIMITED",
        message: "Too many stay searches. Try again shortly.",
        retryAfterSec: retryAfter,
      });
      return;
    }
    try {
      const requestUrl = new URL(req.url, "http://localhost");
      const query = requestUrl.searchParams.get("q") || "";
      const hotels = await searchHotels(query);
      sendJson(res, 200, { hotels });
      return;
    } catch (error) {
      sendJson(res, 400, {
        error: "STAY_SEARCH_FAILED",
        message: error.message || "Unable to search hotels.",
      });
      return;
    }
  }

  if (req.method === "POST" && req.url === "/route/preview") {
    const retryAfter = rateLimitExceeded(req, "route-preview", 80);
    if (retryAfter) {
      sendJson(res, 429, {
        error: "RATE_LIMITED",
        message: "Too many route previews. Try again shortly.",
        retryAfterSec: retryAfter,
      });
      return;
    }
    try {
      const payload = await readJsonBody(req);
      const route = await fetchRoutePreview(payload);

      sendJson(res, 200, route);
      return;
    } catch (error) {
      sendJson(res, 400, {
        error: "ROUTE_PREVIEW_FAILED",
        message: error.message || "Unable to preview the route.",
      });
      return;
    }
  }

  if (req.method === "POST" && req.url === "/locations/reverse") {
    const retryAfter = rateLimitExceeded(req, "locations-reverse", 90);
    if (retryAfter) {
      sendJson(res, 429, {
        error: "RATE_LIMITED",
        message: "Too many reverse lookups. Try again shortly.",
        retryAfterSec: retryAfter,
      });
      return;
    }
    try {
      const payload = await readJsonBody(req);
      const latitude = Number(payload.latitude);
      const longitude = Number(payload.longitude);

      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        sendJson(res, 400, {
          error: "INVALID_COORDINATES",
          message: "Latitude and longitude are required for map selection.",
        });
        return;
      }

      const location = await reverseGeocodePakistanLocation(latitude, longitude);
      sendJson(res, 200, { location });
      return;
    } catch (error) {
      sendJson(res, 400, {
        error: "REVERSE_LOOKUP_FAILED",
        message: error.message || "Unable to resolve the clicked map point.",
      });
      return;
    }
  }

  if (req.method === "POST" && req.url === "/itinerary/generate") {
    const retryAfter = rateLimitExceeded(req, "itinerary-generate", 15);
    if (retryAfter) {
      sendJson(res, 429, {
        error: "RATE_LIMITED",
        message: "Too many itinerary generations. Try again shortly.",
        retryAfterSec: retryAfter,
      });
      return;
    }
    try {
      const payload = await readJsonBody(req);
      const result = await generateItineraryPlan(payload);
      sendJson(res, 200, result);
      return;
    } catch (error) {
      sendJson(res, 400, {
        error: "ITINERARY_GENERATE_FAILED",
        message: error.message || "Unable to generate itinerary.",
      });
      return;
    }
  }

  if (req.method === "POST" && req.url === "/analyze") {
    const retryAfter = rateLimitExceeded(req, "analyze", 40);
    if (retryAfter) {
      sendJson(res, 429, {
        error: "RATE_LIMITED",
        message: "Too many analysis runs. Try again shortly.",
        retryAfterSec: retryAfter,
      });
      return;
    }
    try {
      const payload = await readJsonBody(req);
      const itinerary = payload.itinerary?.trim();

      if (!itinerary) {
        sendJson(res, 400, {
          error: "INVALID_INPUT",
          message: "Please provide an itinerary before running the stress test.",
        });
        return;
      }

      const token = getBearerToken(req);
      const user = token ? await getUserFromToken(token) : null;

      const result = await analyzeItinerary(payload);

      const tripsCollection = await getTripsCollection();
      const now = new Date().toISOString();
      const tripDoc = {
        createdAt: now,
        updatedAt: now,
        user: user
          ? { id: user.id, name: user.name, email: user.email }
          : null,
        status: result.status,
        region: result.region,
        destination: result.destination,
        analysis: result,
      };

      const insertResult = await tripsCollection.insertOne(tripDoc);
      const tripId = String(insertResult.insertedId);

      sendJson(res, 200, {
        ...result,
        tripId,
      });
      return;
    } catch (error) {
      sendJson(res, 400, {
        error: "BAD_REQUEST",
        message: error.message || "Unable to process the request.",
      });
      return;
    }
  }

  if (req.method === "POST" && /^\/trips\/[^/]+\/confirm$/.test(req.url)) {
    try {
      const token = getBearerToken(req);
      const user = token ? await getUserFromToken(token) : null;

      const requestUrl = new URL(req.url, "http://localhost");
      const pathParts = requestUrl.pathname.split("/");
      const tripId = pathParts[2];

      if (!tripId) {
        sendJson(res, 400, { error: "INVALID_TRIP_ID", message: "TripId is required." });
        return;
      }

      if (!ObjectId.isValid(tripId)) {
        sendJson(res, 400, { error: "INVALID_TRIP_ID", message: "TripId is not a valid ObjectId." });
        return;
      }

      const payload = await readJsonBody(req);
      const pivotType = String(
        payload.pivotType || payload.decision || payload.actionType || "",
      );
      const selectedAction = payload.selectedAction ? String(payload.selectedAction) : null;

      const allowed = new Set(["proceed", "wait", "reroute"]);
      if (!allowed.has(pivotType)) {
        sendJson(res, 400, {
          error: "INVALID_PIVOT_TYPE",
          message: "pivotType must be one of proceed|wait|reroute.",
        });
        return;
      }

      const tripsCollection = await getTripsCollection();
      const now = new Date().toISOString();

      const existing = await tripsCollection.findOne({ _id: new ObjectId(tripId) });
      if (!existing) {
        sendJson(res, 404, { error: "TRIP_NOT_FOUND", message: "Trip not found." });
        return;
      }

      await tripsCollection.updateOne(
        { _id: new ObjectId(tripId) },
        {
          $set: {
            confirmedAt: now,
            confirmation: {
              pivotType,
              selectedAction,
              confirmedBy: user ? { id: user.id, name: user.name, email: user.email } : null,
            },
          },
          $currentDate: { updatedAt: true },
        },
      );

      sendJson(res, 200, { ok: true, tripId });
      return;
    } catch (error) {
      sendJson(res, 400, {
        error: "CONFIRM_FAILED",
        message: error.message || "Unable to confirm pivot.",
      });
      return;
    }
  }

  if (req.method === "POST" && /^\/trips\/[^/]+\/feedback$/.test(req.url)) {
    try {
      const token = getBearerToken(req);
      const user = token ? await getUserFromToken(token) : null;

      const requestUrl = new URL(req.url, "http://localhost");
      const pathParts = requestUrl.pathname.split("/");
      const tripId = pathParts[2];

      if (!tripId) {
        sendJson(res, 400, { error: "INVALID_TRIP_ID", message: "TripId is required." });
        return;
      }

      if (!ObjectId.isValid(tripId)) {
        sendJson(res, 400, { error: "INVALID_TRIP_ID", message: "TripId is not a valid ObjectId." });
        return;
      }

      const payload = await readJsonBody(req);
      const ratingRaw = payload.rating ?? payload.score ?? payload.ratingScore;
      const rating = ratingRaw === undefined || ratingRaw === null ? NaN : Number(ratingRaw);
      const comment = payload.comment ? String(payload.comment) : null;

      if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
        sendJson(res, 400, {
          error: "INVALID_RATING",
          message: "rating must be a number from 1 to 5.",
        });
        return;
      }

      const tripsCollection = await getTripsCollection();
      const now = new Date().toISOString();

      const existing = await tripsCollection.findOne({ _id: new ObjectId(tripId) });
      if (!existing) {
        sendJson(res, 404, { error: "TRIP_NOT_FOUND", message: "Trip not found." });
        return;
      }

      await tripsCollection.updateOne(
        { _id: new ObjectId(tripId) },
        {
          $set: {
            feedback: {
              rating,
              comment,
              createdAt: now,
              submittedBy: user ? { id: user.id, name: user.name, email: user.email } : null,
            },
          },
          $currentDate: { updatedAt: true },
        },
      );

      sendJson(res, 200, { ok: true, tripId });
      return;
    } catch (error) {
      sendJson(res, 400, {
        error: "FEEDBACK_FAILED",
        message: error.message || "Unable to submit feedback.",
      });
      return;
    }
  }

  sendJson(res, 200, {
    message: "Ramble backend foundation is running.",
    endpoints: [
      "/health",
      "/auth/signup",
      "/auth/login",
      "/auth/me",
      "/community/threads",
      "/community/threads/:id/messages",
      "/stays/search?q=...",
      "/itinerary/generate",
      "/analyze",
      "/trips/:tripId/confirm",
      "/trips/:tripId/feedback",
      "/locations/suggest?q=...",
      "/locations/reverse",
      "/route/preview",
    ],
  });
});

const port = process.env.PORT || 4000;

server.listen(port, () => {
  console.log(`Ramble backend listening on http://localhost:${port}`);
});
