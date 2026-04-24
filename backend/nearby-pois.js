/**
 * Fetch nearby named places from OpenStreetMap via the Overpass API.
 * Complements curated anchors in destination-anchors.js — not a replacement for verification.
 */

const { withTtlCache } = require("./ttl-cache");

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const POI_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const DEFAULT_RADIUS_TOURISM_M = 22_000;
const DEFAULT_RADIUS_FOOD_M = 12_000;

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return 6371 * c;
}

function getElementCoords(el) {
  if (typeof el.lat === "number" && typeof el.lon === "number") {
    return { lat: el.lat, lon: el.lon };
  }
  if (el.center && typeof el.center.lat === "number") {
    return { lat: el.center.lat, lon: el.center.lon };
  }
  return null;
}

function getName(tags) {
  if (!tags || typeof tags !== "object") {
    return "";
  }
  const name =
    tags.name ||
    tags["name:en"] ||
    tags["name:ur"] ||
    tags["name:latin"] ||
    "";
  return String(name).trim();
}

function categorize(tags) {
  const t = tags?.tourism;
  const a = tags?.amenity;
  if (t === "viewpoint") {
    return "viewpoint";
  }
  if (t === "museum" || t === "gallery") {
    return "attraction";
  }
  if (t === "attraction" || t === "zoo") {
    return "attraction";
  }
  if (a === "restaurant" || a === "cafe" || a === "fast_food" || a === "food_court") {
    return "dining";
  }
  return null;
}

function buildOverpassQuery(lat, lon, rTourism, rFood) {
  return `
[out:json][timeout:28];
(
  nwr["tourism"~"viewpoint|attraction|museum|gallery|zoo"](around:${rTourism},${lat},${lon});
  nwr["amenity"~"restaurant|cafe|fast_food|food_court"](around:${rFood},${lat},${lon});
);
out center tags 100;
`.trim();
}

/**
 * @param {number} lat
 * @param {number} lon
 * @returns {Promise<{ viewpoints: string[], attractions: string[], dining: string[], source: string }>}
 */
async function fetchNearbyPoisFromOverpassUncached(lat, lon, options = {}) {
  const radiusTourismMeters = Number(options.radiusTourismMeters);
  const radiusFoodMeters = Number(options.radiusFoodMeters);
  const rTourism =
    Number.isFinite(radiusTourismMeters) && radiusTourismMeters > 0
      ? Math.min(120_000, Math.max(2_000, Math.floor(radiusTourismMeters)))
      : DEFAULT_RADIUS_TOURISM_M;
  const rFood =
    Number.isFinite(radiusFoodMeters) && radiusFoodMeters > 0
      ? Math.min(35_000, Math.max(1_000, Math.floor(radiusFoodMeters)))
      : DEFAULT_RADIUS_FOOD_M;

  const query = buildOverpassQuery(
    lat,
    lon,
    rTourism,
    rFood,
  );

  const response = await fetch(OVERPASS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "RambleMVP/1.0 (itinerary POI fetch)",
    },
    body: `data=${encodeURIComponent(query)}`,
  });

  if (!response.ok) {
    throw new Error(`Overpass responded with ${response.status}`);
  }

  const data = await response.json();
  const elements = Array.isArray(data.elements) ? data.elements : [];

  const viewpoints = [];
  const attractions = [];
  const dining = [];
  const withDist = [];

  for (const el of elements) {
    const tags = el.tags || {};
    const name = getName(tags);
    if (!name || name.length < 2) {
      continue;
    }
    const coords = getElementCoords(el);
    if (!coords) {
      continue;
    }
    const dist = haversineKm(lat, lon, coords.lat, coords.lon);
    const cat = categorize(tags);
    if (!cat) {
      continue;
    }
    withDist.push({ name, cat, dist });
  }

  withDist.sort((a, b) => a.dist - b.dist);

  const seenV = new Set();
  const seenA = new Set();
  const seenD = new Set();

  for (const row of withDist) {
    const k = row.name.toLowerCase();
    if (row.cat === "viewpoint") {
      if (seenV.has(k)) continue;
      seenV.add(k);
      viewpoints.push(row.name);
    } else if (row.cat === "attraction") {
      if (seenA.has(k)) continue;
      seenA.add(k);
      attractions.push(row.name);
    } else if (row.cat === "dining") {
      if (seenD.has(k)) continue;
      seenD.add(k);
      dining.push(row.name);
    }
  }

  return {
    viewpoints: viewpoints.slice(0, 12),
    attractions: attractions.slice(0, 18),
    dining: dining.slice(0, 14),
    source: "openstreetmap-overpass",
  };
}

/**
 * Cached OSM POIs around the anchor destination coordinates.
 */
async function fetchNearbyPois(lat, lon, options = {}) {
  const radiusTourismMeters = Number(options.radiusTourismMeters);
  const radiusFoodMeters = Number(options.radiusFoodMeters);
  const rTourism =
    Number.isFinite(radiusTourismMeters) && radiusTourismMeters > 0
      ? Math.min(120_000, Math.max(2_000, Math.floor(radiusTourismMeters)))
      : DEFAULT_RADIUS_TOURISM_M;
  const rFood =
    Number.isFinite(radiusFoodMeters) && radiusFoodMeters > 0
      ? Math.min(35_000, Math.max(1_000, Math.floor(radiusFoodMeters)))
      : DEFAULT_RADIUS_FOOD_M;
  const keyLat = Number(lat).toFixed(3);
  const keyLon = Number(lon).toFixed(3);
  const cacheKey = `pois:overpass:${keyLat}:${keyLon}:rt${rTourism}:rf${rFood}`;

  return withTtlCache(cacheKey, POI_CACHE_TTL_MS, () =>
    fetchNearbyPoisFromOverpassUncached(lat, lon, {
      radiusTourismMeters: rTourism,
      radiusFoodMeters: rFood,
    }),
  );
}

/**
 * Merge OSM results first, then curated fallbacks (deduped, capped).
 */
function mergeDynamicPois(base, dynamic) {
  function mergeLists(primary, secondary, max) {
    const out = [];
    const seen = new Set();
    for (const x of [...primary, ...secondary]) {
      const s = String(x || "").trim();
      if (!s) {
        continue;
      }
      const k = s.toLowerCase();
      if (seen.has(k)) {
        continue;
      }
      seen.add(k);
      out.push(s);
      if (out.length >= max) {
        break;
      }
    }
    return out;
  }

  const attractionsCombined = mergeLists(
    [...dynamic.viewpoints, ...dynamic.attractions],
    base.attractions,
    22,
  );

  const diningCombined = mergeLists(dynamic.dining, base.dining, 14);

  return {
    ...base,
    attractions: attractionsCombined,
    dining: diningCombined,
  };
}

module.exports = {
  fetchNearbyPois,
  mergeDynamicPois,
};
