require("dotenv").config();

const http = require("http");
const { analyzeItinerary } = require("./analysis");
const { signupUser, loginUser, getUserFromToken } = require("./auth");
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

  if (req.method === "POST" && req.url === "/analyze") {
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

      const result = await analyzeItinerary(payload);
      sendJson(res, 200, result);
      return;
    } catch (error) {
      sendJson(res, 400, {
        error: "BAD_REQUEST",
        message: error.message || "Unable to process the request.",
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
      "/analyze",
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
