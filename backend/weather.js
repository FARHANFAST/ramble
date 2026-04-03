const { withTtlCache } = require("./ttl-cache");

const WEATHER_SNAPSHOT_CACHE_TTL_MS = 5 * 60 * 1000;

const WEATHER_API_BASE_URL = "https://api.weatherapi.com/v1/forecast.json";
const WEATHER_API_DOCS_URL = "https://www.weatherapi.com/docs/";
const FREE_FORECAST_DAYS = 3;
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

function formatProviderDate(value) {
  return value ? String(value).slice(0, 10) : null;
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

async function fetchWeatherSnapshotForDestinationUncached({
  destination,
  region,
  travelDate,
  selectedDestination,
}) {
  const apiKey = process.env.WEATHERAPI_API_KEY;
  const requestedDate = normalizeTravelDate(travelDate);

  if (!apiKey) {
    throw new Error(
      "WEATHERAPI_API_KEY is missing. Add it to the backend environment before using live weather.",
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

  const query = buildResolvedQuery(destination, selectedDestination, region);
  const baseUrl = new URL(WEATHER_API_BASE_URL);

  baseUrl.searchParams.set("key", apiKey);
  baseUrl.searchParams.set("q", query);
  baseUrl.searchParams.set("days", String(FREE_FORECAST_DAYS));
  baseUrl.searchParams.set("aqi", "no");
  baseUrl.searchParams.set("alerts", "no");

  const response = await fetch(baseUrl, {
    headers: {
      "User-Agent": "RambleMVP/1.0",
    },
  });

  if (!response.ok) {
    throw new Error(`WeatherAPI responded with ${response.status}.`);
  }

  const data = await response.json();
  if (data.error) {
    throw new Error(data.error.message || "WeatherAPI returned an error.");
  }

  const forecastDays = data.forecast?.forecastday || [];
  const location = data.location;

  if (!forecastDays.length || !location) {
    throw new Error("WeatherAPI did not return a usable forecast window.");
  }

  const availableDates = forecastDays
    .map((entry) => formatProviderDate(entry.date))
    .filter(Boolean);
  const selectedForecast =
    forecastDays.find((entry) => formatProviderDate(entry.date) === requestedDate) ||
    forecastDays[0];
  const day = selectedForecast?.day;
  const selectedDate = formatProviderDate(selectedForecast?.date);
  const hourlyForecast = selectedForecast?.hour || [];

  if (!day || !selectedDate) {
    throw new Error("WeatherAPI did not return a usable daily forecast entry.");
  }

  const exactDateMatch = selectedDate === requestedDate;
  const dateNotice = exactDateMatch
    ? null
    : `Extended forecast unavailable. Focusing on immediate 48-hour real-time pivots using ${selectedDate}.`;

  const snapshot = {
    destination,
    region,
    date: selectedDate,
    requestedDate,
    exactDateMatch,
    dateNotice,
    availableDates,
    locationLabel: buildLocationLabel(location, selectedDestination, destination, region),
    resolvedQuery: query,
    latitude: location.lat,
    longitude: location.lon,
    conditionLabel: day.condition?.text || "Variable conditions",
    temperatureMax: day.maxtemp_c ?? null,
    temperatureMin: day.mintemp_c ?? null,
    precipitationSum: day.totalprecip_mm ?? null,
    precipitationProbabilityMax: day.daily_chance_of_rain
      ? Number(day.daily_chance_of_rain)
      : 0,
    chanceOfSnow: day.daily_chance_of_snow ? Number(day.daily_chance_of_snow) : 0,
    windSpeedMax: day.maxwind_kph ?? null,
    sourceUrl: WEATHER_API_DOCS_URL,
    provider: "WeatherAPI",
    planMode: "free-tier-safe",
    forecastWindowDays: FREE_FORECAST_DAYS,
    hourly: hourlyForecast.map((entry) => ({
      time: entry.time,
      temperature: entry.temp_c,
      conditionLabel: entry.condition?.text || "Variable conditions",
      chanceOfRain: entry.chance_of_rain ? Number(entry.chance_of_rain) : 0,
      chanceOfSnow: entry.chance_of_snow ? Number(entry.chance_of_snow) : 0,
      windSpeed: entry.wind_kph,
      precipitationMm: entry.precip_mm,
    })),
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
};
