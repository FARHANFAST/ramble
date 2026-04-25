const { withTtlCache } = require("./ttl-cache");

const ROUTE_PREVIEW_CACHE_TTL_MS = 3 * 60 * 1000;

const MAPBOX_DIRECTIONS_URL = "https://api.mapbox.com/directions/v5/mapbox";

const TRANSPORT_PROFILE_MAP = {
  "Mixed itinerary": "driving",
  "Private car": "driving",
  "Jeep transfer": "driving",
  "Public transport": "driving",
  "Walking / hiking": "walking",
};

function assertPoint(name, point) {
  if (
    !point ||
    typeof point.latitude !== "number" ||
    typeof point.longitude !== "number"
  ) {
    throw new Error(`${name} must be selected from the dropdown before routing.`);
  }
}

function getProfile(transportMode) {
  return TRANSPORT_PROFILE_MAP[transportMode] || "driving";
}

function round(value, digits = 2) {
  return Number(value.toFixed(digits));
}

function summarizeRoute(route) {
  return {
    distanceKm: round(route.distance / 1000),
    durationMinutes: Math.round(route.duration / 60),
    geometry: route.geometry,
    legs: (route.legs || []).map((leg) => ({
      distanceKm: round((leg.distance || 0) / 1000),
      durationMinutes: Math.round((leg.duration || 0) / 60),
      summary: leg.summary || "",
    })),
  };
}

async function fetchRoutePreviewUncached({ origin, destination, transportMode }) {
  const token = process.env.MAPBOX_ACCESS_TOKEN;

  if (!token) {
    throw new Error(
      "MAPBOX_ACCESS_TOKEN is missing. Add it to the backend environment before using live routing.",
    );
  }

  assertPoint("Origin", origin);
  assertPoint("Destination", destination);

  const profile = getProfile(transportMode);
  const coordinates = `${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`;
  const url = new URL(`${MAPBOX_DIRECTIONS_URL}/${profile}/${coordinates}`);

  url.searchParams.set("access_token", token);
  url.searchParams.set("alternatives", "true");
  url.searchParams.set("geometries", "geojson");
  url.searchParams.set("overview", "full");
  url.searchParams.set("steps", "false");
  url.searchParams.set("annotations", "distance,duration");

  const response = await fetch(url, {
    headers: {
      "User-Agent": "RambleMVP/1.0",
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Mapbox directions responded with ${response.status}.`);
  }

  const data = await response.json();
  const routes = Array.isArray(data.routes) ? data.routes : [];

  if (!routes.length) {
    throw new Error("No viable route found for the selected origin and destination.");
  }

  const primaryRoute = routes[0];
  const alternateRoutes = routes.slice(1, 3).map(summarizeRoute);

  return {
    profile,
    origin,
    destination,
    primaryRoute: summarizeRoute(primaryRoute),
    alternateRoutes,
    waypoints: Array.isArray(data.waypoints) ? data.waypoints : [],
  };
}

async function fetchRoutePreview(args) {
  const { origin, destination, transportMode } = args;
  if (
    !origin ||
    typeof origin.latitude !== "number" ||
    typeof origin.longitude !== "number" ||
    !destination ||
    typeof destination.latitude !== "number" ||
    typeof destination.longitude !== "number"
  ) {
    return fetchRoutePreviewUncached(args);
  }

  const profile = getProfile(transportMode);
  const cacheKey = `route:${profile}:${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`;

  return withTtlCache(cacheKey, ROUTE_PREVIEW_CACHE_TTL_MS, () =>
    fetchRoutePreviewUncached(args),
  );
}

module.exports = {
  fetchRoutePreview,
};
