const { withTtlCache } = require("./ttl-cache");

const WEATHER_SNAPSHOT_CACHE_TTL_MS = 5 * 60 * 1000;

/** OpenWeatherMap 5 day / 3 hour forecast (free tier). */
const OPENWEATHER_FORECAST_URL = "https://api.openweathermap.org/data/2.5/forecast";
const OPENWEATHER_DOCS_URL = "https://openweathermap.org/api";
/** Max days returned by the 5-day forecast API (3-hour steps). */
const FREE_FORECAST_DAYS = 5;
const MAPBOX_GEOCODING_URL = "https://api.mapbox.com/geocoding/v5/mapbox.places";

const MAPBOX_PLACE_TYPES_TO_EXCLUDE = new Set([
  "country",
  "region",
  "postcode",
]);

const PROVINCE_ALIASES = {
  Punjab: ["punjab"],
  Sindh: ["sindh"],
  Balochistan: ["balochistan"],
  "Khyber Pakhtunkhwa": [
    "khyber pakhtunkhwa",
    "kpk",
    "north west frontier",
    "hazara",
    "mansehra",
    "abbottabad",
    "swat",
    "dir",
    "chitral",
  ],
  "Gilgit-Baltistan": ["gilgit-baltistan", "gilgit baltistan", "northern areas"],
  "Azad Jammu and Kashmir": [
    "azad jammu and kashmir",
    "ajk",
    "azad kashmir",
    "kashmir",
  ],
  "Islamabad Capital Territory": [
    "islamabad capital territory",
    "islamabad",
    "ict",
    "federal capital",
  ],
};

function buildLocationQuery(destination, region) {
  const normalizedDestination = (destination || "").trim();
  const normalizedRegion = (region || "").trim();

  if (!normalizedDestination) {
    throw new Error("A destination is required for destination-specific weather.");
  }

  if (normalizedDestination.toLowerCase().includes("pakistan")) {
    return normalizedDestination;
  }

  return normalizedRegion
    ? `${normalizedDestination}, ${normalizedRegion}, Pakistan`
    : `${normalizedDestination}, Pakistan`;
}

function normalizeTravelDate(travelDate) {
  const candidate = (travelDate || "").trim();
  const fallback = new Date().toISOString().slice(0, 10);

  if (!candidate) {
    return fallback;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(candidate)) {
    throw new Error("Travel date must use YYYY-MM-DD format.");
  }

  return candidate;
}

function getForecastWindow(date) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);

  const target = new Date(`${date}T00:00:00`);
  const diffMs = target.getTime() - start.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  return {
    diffDays,
    withinFreeWindow: diffDays >= 0 && diffDays < FREE_FORECAST_DAYS,
  };
}

/**
 * OpenWeather returns UTC `dt`; `timezone` is city offset in seconds from UTC.
 * Shifted epoch ms yields local wall-clock when read with getUTC* (OWM convention).
 */
function owmLocalDateString(dtUtcSeconds, timezoneSeconds) {
  const ms = dtUtcSeconds * 1000 + timezoneSeconds * 1000;
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  return `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function owmLocalDateTimeString(dtUtcSeconds, timezoneSeconds) {
  const ms = dtUtcSeconds * 1000 + timezoneSeconds * 1000;
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  return `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")} ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`;
}

/** Local wall-clock hour (0–23) for OpenWeather `dt` + city timezone offset. */
function owmLocalHour(dtUtcSeconds, timezoneSeconds) {
  const ms = dtUtcSeconds * 1000 + timezoneSeconds * 1000;
  return new Date(ms).getUTCHours();
}

function formatLocalTime12h(dtUtcSeconds, timezoneSeconds) {
  const ms = dtUtcSeconds * 1000 + timezoneSeconds * 1000;
  const d = new Date(ms);
  let h = d.getUTCHours();
  const m = d.getUTCMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12;
  if (h === 0) {
    h = 12;
  }
  return `${h}:${String(m).padStart(2, "0")} ${ampm}`;
}

/**
 * Raw 5-day / 3-hour forecast for itinerary generation (same endpoint as snapshot).
 * @param {number} lat
 * @param {number} lon
 */
async function fetchOpenWeatherForecastRaw(lat, lon) {
  const apiKey = process.env.OPENWEATHERMAP_API_KEY;
  if (!apiKey) {
    throw new Error(
      "OPENWEATHERMAP_API_KEY is missing. Add it to the backend environment before using live weather.",
    );
  }

  const baseUrl = new URL(OPENWEATHER_FORECAST_URL);
  baseUrl.searchParams.set("lat", String(lat));
  baseUrl.searchParams.set("lon", String(lon));
  baseUrl.searchParams.set("appid", apiKey);
  baseUrl.searchParams.set("units", "metric");

  const response = await fetch(baseUrl, {
    headers: {
      "User-Agent": "RambleMVP/1.0",
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const msg = data?.message || data?.cod || response.status;
    throw new Error(`OpenWeatherMap responded with ${response.status}: ${msg}`);
  }

  const list = Array.isArray(data.list) ? data.list : [];
  const city = data.city || {};
  const timezoneSeconds = typeof city.timezone === "number" ? city.timezone : 0;

  if (!list.length) {
    throw new Error("OpenWeatherMap did not return forecast data.");
  }

  return { list, city, timezoneSeconds };
}

function pickBestOutdoorWindowHint(dayItems, timezoneSeconds) {
  if (!dayItems?.length) {
    return "Daylight hours (verify live conditions)";
  }
  let best = null;
  let bestPop = 2;
  for (const entry of dayItems) {
    if (!entry.dt) {
      continue;
    }
    const hour = owmLocalHour(entry.dt, timezoneSeconds);
    if (hour < 6 || hour > 18) {
      continue;
    }
    const pop = typeof entry.pop === "number" ? entry.pop : 0;
    if (best === null || pop < bestPop) {
      bestPop = pop;
      best = entry;
    }
  }
  if (!best) {
    return "Morning to afternoon (verify live conditions)";
  }
  return `~${formatLocalTime12h(best.dt, timezoneSeconds)} local (lower precipitation risk in forecast)`;
}

/**
 * One row per calendar day in the forecast window, sorted by date, with aggregates + outdoor hint.
 * @param {unknown[]} list
 * @param {number} timezoneSeconds
 */
function buildDailyForecastSummaries(list, timezoneSeconds) {
  const byLocalDate = new Map();
  for (const item of list) {
    if (!item.dt) {
      continue;
    }
    const dateKey = owmLocalDateString(item.dt, timezoneSeconds);
    if (!byLocalDate.has(dateKey)) {
      byLocalDate.set(dateKey, []);
    }
    byLocalDate.get(dateKey).push(item);
  }

  const dates = [...byLocalDate.keys()].sort();
  return dates.map((date) => {
    const items = byLocalDate.get(date) || [];
    const agg = aggregateOwmDay(items, timezoneSeconds);
    return {
      date,
      conditionLabel: agg.conditionLabel,
      temperatureMin: agg.temperatureMin,
      temperatureMax: agg.temperatureMax,
      precipitationProbabilityMax: agg.precipitationProbabilityMax,
      precipitationSumMm: agg.precipitationSum,
      windSpeedMaxKph: agg.windSpeedMax,
      chanceOfSnow: agg.chanceOfSnow,
      bestOutdoorWindowHint: pickBestOutdoorWindowHint(items, timezoneSeconds),
    };
  });
}

function scoreSuggestion(entry, query) {
  const normalizedQuery = query.toLowerCase();
  const label = `${entry.name} ${entry.region || ""} ${entry.country || ""}`.toLowerCase();

  if (label === normalizedQuery) {
    return 100;
  }

  if (label.startsWith(normalizedQuery)) {
    return 80;
  }

  if (entry.name?.toLowerCase() === normalizedQuery) {
    return 70;
  }

  if (entry.name?.toLowerCase().startsWith(normalizedQuery)) {
    return 60;
  }

  if (label.includes(normalizedQuery)) {
    return 40;
  }

  return 0;
}

function normalizeSuggestion(entry) {
  return {
    id: `${entry.name}-${entry.latitude}-${entry.longitude}`,
    name: entry.name,
    region: entry.region,
    country: entry.country,
    latitude: entry.latitude,
    longitude: entry.longitude,
    label: [entry.name, entry.region, entry.country].filter(Boolean).join(", "),
  };
}

function normalizeSearchText(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[.,/#!$%^&*;:{}=_`~()'"?-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildMapboxQueryVariants(query, region) {
  const trimmedQuery = String(query || "").trim();
  const trimmedRegion = String(region || "").trim();
  const variants = new Set([trimmedQuery, `${trimmedQuery}, Pakistan`]);

  if (trimmedRegion && trimmedRegion !== "All Pakistan") {
    variants.add(`${trimmedQuery}, ${trimmedRegion}, Pakistan`);
  }

  return [...variants].filter(Boolean);
}

function isPakistanAddress(address = {}, displayName = "") {
  const countryCode = String(address.country_code || "").toLowerCase();
  const country = String(address.country || "").toLowerCase();
  const normalizedDisplayName = String(displayName || "").toLowerCase();

  return (
    countryCode === "pk" ||
    country.includes("pakistan") ||
    normalizedDisplayName.includes("pakistan")
  );
}

function shouldKeepMapboxFeature(feature) {
  const placeTypes = Array.isArray(feature.place_type) ? feature.place_type : [];
  return !placeTypes.some((type) => MAPBOX_PLACE_TYPES_TO_EXCLUDE.has(String(type)));
}

function inferRegionFromDisplayName(displayName = "") {
  const parts = String(displayName)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length < 2) {
    return "";
  }

  return parts.find((part) => {
    const normalizedPart = part.toLowerCase();
    return Object.values(PROVINCE_ALIASES).some((aliases) =>
      aliases.some((alias) => normalizedPart.includes(alias)),
    );
  }) || "";
}

function normalizeProvinceRegion(...values) {
  const combined = values
    .filter(Boolean)
    .map((value) => String(value).toLowerCase())
    .join(" ");

  const matchedProvince = Object.entries(PROVINCE_ALIASES).find(([, aliases]) =>
    aliases.some((alias) => combined.includes(alias)),
  );

  return matchedProvince ? matchedProvince[0] : "";
}

function buildSuggestionFromMapboxFeature(feature) {
  const context = Array.isArray(feature.context) ? feature.context : [];
  const regionEntry = context.find((entry) => String(entry.id || "").startsWith("region."));
  const placeEntry = context.find((entry) => String(entry.id || "").startsWith("place."));
  const districtEntry = context.find((entry) => String(entry.id || "").startsWith("district."));
  const countryEntry = context.find((entry) => String(entry.id || "").startsWith("country."));
  const center = Array.isArray(feature.center) ? feature.center : [];
  const longitude = Number(center[0]);
  const latitude = Number(center[1]);
  const name = feature.text || feature.place_name?.split(",")[0] || "";
  const rawRegion = regionEntry?.text || districtEntry?.text || placeEntry?.text || "";
  const region =
    normalizeProvinceRegion(
      rawRegion,
      feature.place_name,
      regionEntry?.text,
      districtEntry?.text,
      placeEntry?.text,
    ) || rawRegion;
  const country = countryEntry?.text || "Pakistan";

  return {
    id: String(feature.id || `${name}-${latitude}-${longitude}`),
    name,
    region,
    country,
    latitude,
    longitude,
    label: [name, region, country].filter(Boolean).join(", "),
    sourceLabel: feature.place_name || "",
    className: Array.isArray(feature.place_type) ? feature.place_type[0] || "" : "",
    typeName: Array.isArray(feature.place_type) ? feature.place_type.join(",") : "",
    importance: Number(feature.relevance || 0),
  };
}

function scoreMapboxSuggestion(entry, query) {
  const normalizedQuery = normalizeSearchText(query);
  const normalizedName = normalizeSearchText(entry.name);
  const normalizedLabel = normalizeSearchText(entry.label || entry.sourceLabel || "");
  let score = 0;

  if (normalizedName === normalizedQuery) {
    score += 200;
  }
  if (normalizedName.startsWith(normalizedQuery)) {
    score += 120;
  }
  if (normalizedName.includes(normalizedQuery)) {
    score += 80;
  }
  if (normalizedLabel.includes(normalizedQuery)) {
    score += 50;
  }
  if (
    entry.className === "poi" ||
    entry.className === "address" ||
    entry.className === "neighborhood" ||
    entry.className === "locality"
  ) {
    score += 18;
  }
  if (
    normalizedLabel.includes("peak") ||
    normalizedLabel.includes("meadow") ||
    normalizedLabel.includes("meadows") ||
    normalizedLabel.includes("forest") ||
    normalizedLabel.includes("valley") ||
    normalizedLabel.includes("top") ||
    normalizedLabel.includes("pass") ||
    normalizedLabel.includes("lake")
  ) {
    score += 20;
  }

  return score + entry.importance * 10;
}

async function fetchMapboxGeocodingResults(url) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "RambleMVP/1.0",
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    if (response.status === 404 || response.status === 429) {
      return [];
    }
    throw new Error(`Location search responded with ${response.status}.`);
  }

  const data = await response.json();
  return Array.isArray(data.features) ? data.features : [];
}

async function reverseGeocodePakistanLocation(latitude, longitude) {
  const apiKey = process.env.MAPBOX_ACCESS_TOKEN;

  if (!apiKey) {
    throw new Error(
      "MAPBOX_ACCESS_TOKEN is missing. Add it to the backend environment before using map selection.",
    );
  }

  const url = new URL(
    `${MAPBOX_GEOCODING_URL}/${longitude},${latitude}.json`,
  );
  url.searchParams.set("access_token", apiKey);
  url.searchParams.set("country", "pk");
  url.searchParams.set("language", "en,ur");
  url.searchParams.set("types", "poi,address,neighborhood,locality,place,district");
  url.searchParams.set("limit", "1");

  const features = await fetchMapboxGeocodingResults(url);
  const bestFeature = features.find((feature) => shouldKeepMapboxFeature(feature));

  if (!bestFeature) {
    return {
      id: `map-point-${latitude}-${longitude}`,
      name: "Selected map point",
      region: "",
      country: "Pakistan",
      latitude,
      longitude,
      label: `Selected map point, Pakistan`,
    };
  }

  return normalizeSuggestion(buildSuggestionFromMapboxFeature(bestFeature));
}

function inferRegionFromAddress(address = {}) {
  return (
    address.state ||
    address.state_district ||
    address.region ||
    address.county ||
    address.city_district ||
    address.municipality ||
    address.locality ||
    address.city ||
    address.town ||
    address.village ||
    address.hamlet ||
    ""
  );
}

function matchesProvince(region, selectedProvince) {
  if (!selectedProvince || selectedProvince === "All Pakistan") {
    return true;
  }

  const normalizedRegion = (region || "").toLowerCase();
  const aliases = PROVINCE_ALIASES[selectedProvince] || [selectedProvince.toLowerCase()];

  return aliases.some((alias) => normalizedRegion.includes(alias));
}

function buildResolvedQuery(destination, selectedDestination, region) {
  if (
    selectedDestination &&
    typeof selectedDestination.latitude === "number" &&
    typeof selectedDestination.longitude === "number"
  ) {
    return `${selectedDestination.latitude},${selectedDestination.longitude}`;
  }

  return buildLocationQuery(destination, region);
}

function buildLocationLabel(location, selectedDestination, destination, region) {
  if (location?.name) {
    return `${location.name}, ${location.region || location.country}`;
  }

  if (selectedDestination?.label) {
    return selectedDestination.label;
  }

  return destination || region;
}

function getHourForItineraryItem(time) {
  if (!time) {
    return null;
  }

  return `${String(time.hour).padStart(2, "0")}:00`;
}

function getHourlyWeatherForTime(hourlyEntries, time) {
  const hourKey = getHourForItineraryItem(time);

  if (!hourKey || !hourlyEntries.length) {
    return null;
  }

  return hourlyEntries.find((entry) => entry.time.endsWith(hourKey)) || null;
}

function assessWeatherRisk(snapshot) {
  if (!snapshot) {
    return {
      level: "unknown",
      summary: "Live weather could not be confirmed for the selected region.",
    };
  }

  const precipitationProbability = snapshot.precipitationProbabilityMax ?? 0;
  const precipitationSum = snapshot.precipitationSum ?? 0;
  const windSpeed = snapshot.windSpeedMax ?? 0;

  if (precipitationProbability >= 70 || precipitationSum >= 10 || windSpeed >= 45) {
    return {
      level: "high",
      summary:
        "Live forecast indicates a strong likelihood of disruption for exposed movement.",
    };
  }

  if (precipitationProbability >= 40 || precipitationSum >= 3 || windSpeed >= 30) {
    return {
      level: "medium",
      summary:
        "Live forecast suggests conditions should be monitored before committing to exposed movement.",
    };
  }

  return {
    level: "low",
    summary:
      "Live forecast looks broadly stable, though route-dependent travel should still be rechecked.",
  };
}

async function fetchWeatherSnapshot(region, travelDate) {
  throw new Error("Destination is required for weather lookup.");
}

function aggregateOwmDay(items, timezoneSeconds) {
  let tempMax = -Infinity;
  let tempMin = Infinity;
  let windMaxKph = 0;
  let precipSumMm = 0;
  let popMax = 0;
  let snowPopMax = 0;

  for (const item of items) {
    const main = item.main || {};
    if (typeof main.temp_max === "number") {
      tempMax = Math.max(tempMax, main.temp_max);
    }
    if (typeof main.temp_min === "number") {
      tempMin = Math.min(tempMin, main.temp_min);
    }
    if (typeof main.temp === "number") {
      tempMax = Math.max(tempMax, main.temp);
      tempMin = Math.min(tempMin, main.temp);
    }
    const windMs = item.wind?.speed;
    if (typeof windMs === "number") {
      windMaxKph = Math.max(windMaxKph, windMs * 3.6);
    }
    const rain3h = item.rain?.["3h"];
    const snow3h = item.snow?.["3h"];
    if (typeof rain3h === "number") {
      precipSumMm += rain3h;
    }
    if (typeof snow3h === "number") {
      precipSumMm += snow3h;
    }
    const pop = typeof item.pop === "number" ? item.pop : 0;
    popMax = Math.max(popMax, pop);
    const w = item.weather?.[0];
    if (w?.main === "Snow" || (snow3h && snow3h > 0)) {
      snowPopMax = Math.max(snowPopMax, pop);
    }
  }

  if (!Number.isFinite(tempMax)) {
    tempMax = null;
  }
  if (!Number.isFinite(tempMin)) {
    tempMin = null;
  }

  const midday = items[Math.floor(items.length / 2)] || items[0];
  const rawCondition =
    midday?.weather?.[0]?.description ||
    items[0]?.weather?.[0]?.description ||
    "Variable conditions";
  const conditionLabel =
    rawCondition.charAt(0).toUpperCase() + rawCondition.slice(1);

  return {
    temperatureMax: tempMax,
    temperatureMin: tempMin,
    precipitationSum: precipSumMm > 0 ? precipSumMm : null,
    precipitationProbabilityMax: Math.round(popMax * 100),
    chanceOfSnow: Math.round(snowPopMax * 100),
    windSpeedMax: windMaxKph > 0 ? windMaxKph : null,
    conditionLabel,
  };
}

async function fetchWeatherSnapshotForDestinationUncached({
  destination,
  region,
  travelDate,
  selectedDestination,
}) {
  const apiKey = process.env.OPENWEATHERMAP_API_KEY;
  const requestedDate = normalizeTravelDate(travelDate);

  if (!apiKey) {
    throw new Error(
      "OPENWEATHERMAP_API_KEY is missing. Add it to the backend environment before using live weather.",
    );
  }

  if (
    !selectedDestination ||
    typeof selectedDestination.latitude !== "number" ||
    typeof selectedDestination.longitude !== "number"
  ) {
    throw new Error(
      "Select an exact destination from the dropdown before running the stress test.",
    );
  }

  const lat = selectedDestination.latitude;
  const lon = selectedDestination.longitude;
  const query = buildResolvedQuery(destination, selectedDestination, region);

  const baseUrl = new URL(OPENWEATHER_FORECAST_URL);
  baseUrl.searchParams.set("lat", String(lat));
  baseUrl.searchParams.set("lon", String(lon));
  baseUrl.searchParams.set("appid", apiKey);
  baseUrl.searchParams.set("units", "metric");

  const response = await fetch(baseUrl, {
    headers: {
      "User-Agent": "RambleMVP/1.0",
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const msg = data?.message || data?.cod || response.status;
    throw new Error(`OpenWeatherMap responded with ${response.status}: ${msg}`);
  }

  const list = Array.isArray(data.list) ? data.list : [];
  const city = data.city || {};
  const timezoneSeconds = typeof city.timezone === "number" ? city.timezone : 0;

  if (!list.length) {
    throw new Error("OpenWeatherMap did not return a usable forecast window.");
  }

  const byLocalDate = new Map();
  for (const item of list) {
    if (!item.dt) {
      continue;
    }
    const dateKey = owmLocalDateString(item.dt, timezoneSeconds);
    if (!byLocalDate.has(dateKey)) {
      byLocalDate.set(dateKey, []);
    }
    byLocalDate.get(dateKey).push(item);
  }

  const availableDates = [...byLocalDate.keys()].sort();
  let selectedDate =
    availableDates.find((d) => d === requestedDate) || availableDates[0];
  if (!selectedDate) {
    throw new Error("OpenWeatherMap did not return a usable daily forecast entry.");
  }

  const dayItems = byLocalDate.get(selectedDate) || [];
  if (!dayItems.length) {
    throw new Error("OpenWeatherMap did not return forecast entries for the selected day.");
  }

  const exactDateMatch = selectedDate === requestedDate;
  const dateNotice = exactDateMatch
    ? null
    : `Extended forecast beyond ${FREE_FORECAST_DAYS} days is not available on this API tier. Using ${selectedDate} for the closest window.`;

  const agg = aggregateOwmDay(dayItems, timezoneSeconds);

  const locationForLabel = {
    name: city.name || selectedDestination.name || destination,
    region: selectedDestination.region || inferRegionFromDisplayName(selectedDestination.label || ""),
    country: city.country || selectedDestination.country || "",
  };

  const snapshot = {
    destination,
    region,
    date: selectedDate,
    requestedDate,
    exactDateMatch,
    dateNotice,
    availableDates,
    locationLabel: buildLocationLabel(
      locationForLabel,
      selectedDestination,
      destination,
      region,
    ),
    resolvedQuery: query,
    latitude: typeof city.coord?.lat === "number" ? city.coord.lat : lat,
    longitude: typeof city.coord?.lon === "number" ? city.coord.lon : lon,
    conditionLabel: agg.conditionLabel,
    temperatureMax: agg.temperatureMax,
    temperatureMin: agg.temperatureMin,
    precipitationSum: agg.precipitationSum,
    precipitationProbabilityMax: agg.precipitationProbabilityMax,
    chanceOfSnow: agg.chanceOfSnow,
    windSpeedMax: agg.windSpeedMax,
    sourceUrl: OPENWEATHER_DOCS_URL,
    provider: "OpenWeatherMap",
    planMode: "free-tier-safe",
    forecastWindowDays: FREE_FORECAST_DAYS,
    hourly: dayItems.map((entry) => {
      const rain3h = entry.rain?.["3h"];
      const snow3h = entry.snow?.["3h"];
      const pop = typeof entry.pop === "number" ? entry.pop : 0;
      const w = entry.weather?.[0];
      const isSnow = w?.main === "Snow" || (snow3h && snow3h > 0);
      const rawDesc = w?.description || "Variable conditions";
      return {
        time: owmLocalDateTimeString(entry.dt, timezoneSeconds),
        temperature: entry.main?.temp ?? null,
        conditionLabel: rawDesc.charAt(0).toUpperCase() + rawDesc.slice(1),
        chanceOfRain: Math.round(pop * 100),
        chanceOfSnow: isSnow ? Math.round(pop * 100) : 0,
        windSpeed:
          typeof entry.wind?.speed === "number" ? entry.wind.speed * 3.6 : null,
        precipitationMm:
          (typeof rain3h === "number" ? rain3h : 0) +
          (typeof snow3h === "number" ? snow3h : 0),
      };
    }),
  };

  return {
    ...snapshot,
    risk: assessWeatherRisk(snapshot),
  };
}

async function fetchWeatherSnapshotForDestination(args) {
  const { destination, region, travelDate, selectedDestination } = args;
  const requestedDate = normalizeTravelDate(travelDate);
  const lat =
    selectedDestination && typeof selectedDestination.latitude === "number"
      ? selectedDestination.latitude
      : "na";
  const lon =
    selectedDestination && typeof selectedDestination.longitude === "number"
      ? selectedDestination.longitude
      : "na";
  const destKey = String(destination || "").slice(0, 96);
  const regionKey = String(region || "").slice(0, 48);
  const cacheKey = `weather:${requestedDate}:${lat}:${lon}:${destKey}:${regionKey}`;

  return withTtlCache(cacheKey, WEATHER_SNAPSHOT_CACHE_TTL_MS, () =>
    fetchWeatherSnapshotForDestinationUncached(args),
  );
}

async function searchPakistanDestinations(query, region) {
  const apiKey = process.env.MAPBOX_ACCESS_TOKEN;
  const trimmedQuery = (query || "").trim();

  if (!apiKey) {
    throw new Error(
      "MAPBOX_ACCESS_TOKEN is missing. Add it to the backend environment before using destination search.",
    );
  }

  if (trimmedQuery.length < 1) {
    return [];
  }

  const queryVariants = buildMapboxQueryVariants(trimmedQuery, region);
  const seen = new Set();

  const searchResults = await Promise.all(
    queryVariants.map(async (variant) => {
      const url = new URL(
        `${MAPBOX_GEOCODING_URL}/${encodeURIComponent(variant)}.json`,
      );
      url.searchParams.set("access_token", apiKey);
      url.searchParams.set("country", "pk");
      url.searchParams.set("limit", "8");
      url.searchParams.set("autocomplete", "true");
      url.searchParams.set("language", "en,ur");
      url.searchParams.set("types", "poi,address,neighborhood,locality,place,district");
      return fetchMapboxGeocodingResults(url);
    }),
  );

  const combinedSuggestions = searchResults
    .flat()
    .filter((entry) => shouldKeepMapboxFeature(entry))
    .filter((entry) => {
      const placeName = String(entry.place_name || "").toLowerCase();
      return placeName.includes("pakistan");
    })
    .map(buildSuggestionFromMapboxFeature)
    .filter((entry) => entry.name)
    .filter(
      (entry) =>
        Number.isFinite(entry.latitude) &&
        Number.isFinite(entry.longitude) &&
        entry.country.toLowerCase().includes("pakistan"),
    )
    .filter((entry) => {
      const key = `${entry.name}-${entry.region}-${entry.latitude}-${entry.longitude}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });

  const provinceFiltered = combinedSuggestions.filter((entry) =>
    matchesProvince(`${entry.region} ${entry.label} ${entry.sourceLabel || ""}`, region),
  );

  const rankedSuggestions = (
    region && region !== "All Pakistan" ? provinceFiltered : combinedSuggestions
  )
    .sort(
      (left, right) =>
        scoreMapboxSuggestion(right, trimmedQuery) -
        scoreMapboxSuggestion(left, trimmedQuery),
    )
    .slice(0, 8)
    .map(normalizeSuggestion);

  return rankedSuggestions;
}

module.exports = {
  fetchWeatherSnapshotForDestination,
  getHourlyWeatherForTime,
  searchPakistanDestinations,
  reverseGeocodePakistanLocation,
  fetchOpenWeatherForecastRaw,
  buildDailyForecastSummaries,
};
