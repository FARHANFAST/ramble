const MAPBOX_GEOCODING_URL = "https://api.mapbox.com/geocoding/v5/mapbox.places";

function normalize(value) {
  return String(value || "").trim();
}

function buildProviderLinks(name, label) {
  const query = encodeURIComponent(`${name} ${label}`.trim());
  const broadQuery = encodeURIComponent(label.trim());
  return {
    googleMaps: `https://www.google.com/maps/search/?api=1&query=${query}`,
    booking: `https://www.booking.com/searchresults.html?ss=${query}`,
    agoda: `https://www.agoda.com/search?city=0&textToSearch=${query}`,
    bookme: `https://bookme.pk/book-hotels-online?search=${broadQuery}`,
  };
}

function toStay(feature) {
  const center = Array.isArray(feature.center) ? feature.center : [];
  const longitude = Number(center[0]);
  const latitude = Number(center[1]);
  const placeName = String(feature.place_name || "");
  const name = String(feature.text || placeName.split(",")[0] || "Hotel").trim();
  const label = placeName || name;

  return {
    id: String(feature.id || `${name}-${latitude}-${longitude}`),
    name,
    label,
    latitude: Number.isFinite(latitude) ? latitude : null,
    longitude: Number.isFinite(longitude) ? longitude : null,
    providerLinks: buildProviderLinks(name, label),
  };
}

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

async function resolveQueryCenter(cleanQuery, token) {
  const url = new URL(`${MAPBOX_GEOCODING_URL}/${encodeURIComponent(cleanQuery)}.json`);
  url.searchParams.set("access_token", token);
  url.searchParams.set("country", "pk");
  url.searchParams.set("types", "place,district,locality,neighborhood,region");
  url.searchParams.set("limit", "1");
  url.searchParams.set("language", "en,ur");

  const response = await fetch(url, {
    headers: {
      "User-Agent": "RambleMVP/1.0",
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  const feature = Array.isArray(data.features) ? data.features[0] : null;
  const center = Array.isArray(feature?.center) ? feature.center : [];
  const longitude = Number(center[0]);
  const latitude = Number(center[1]);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  return { latitude, longitude };
}

async function fetchMapboxHotels(cleanQuery, token, center) {
  const variants = [
    `hotels in ${cleanQuery}`,
    `${cleanQuery} hotel`,
    `${cleanQuery} guest house`,
    `${cleanQuery} resort`,
    "hotel",
    "guest house",
  ];
  const seen = new Set();
  const hotels = [];

  for (const variant of variants) {
    const url = new URL(`${MAPBOX_GEOCODING_URL}/${encodeURIComponent(variant)}.json`);
    url.searchParams.set("access_token", token);
    url.searchParams.set("country", "pk");
    url.searchParams.set("types", "poi");
    url.searchParams.set("language", "en,ur");
    url.searchParams.set("autocomplete", "true");
    url.searchParams.set("limit", "20");
    if (center) {
      url.searchParams.set("proximity", `${center.longitude},${center.latitude}`);
      const delta = 0.8;
      url.searchParams.set(
        "bbox",
        `${center.longitude - delta},${center.latitude - delta},${center.longitude + delta},${center.latitude + delta}`,
      );
    }

    const response = await fetch(url, {
      headers: {
        "User-Agent": "RambleMVP/1.0",
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      continue;
    }

    const data = await response.json();
    const features = Array.isArray(data.features) ? data.features : [];

    for (const feature of features) {
      const stay = toStay(feature);
      const normalizedLabel = stay.label.toLowerCase();
      const normalizedQuery = cleanQuery.toLowerCase();

      if (
        center &&
        Number.isFinite(stay.latitude) &&
        Number.isFinite(stay.longitude) &&
        haversineKm(center.latitude, center.longitude, stay.latitude, stay.longitude) > 180
      ) {
        continue;
      }

      const dedupeKey = `${stay.name.toLowerCase()}-${stay.latitude}-${stay.longitude}`;

      if (seen.has(dedupeKey)) {
        continue;
      }

      seen.add(dedupeKey);
      hotels.push(stay);

      if (hotels.length >= 25) {
        return hotels;
      }
    }
  }

  return hotels;
}

async function fetchNominatimHotels(cleanQuery) {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", `hotel ${cleanQuery} Pakistan`);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "25");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("countrycodes", "pk");

  const response = await fetch(url, {
    headers: {
      "User-Agent": "RambleMVP/1.0",
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    return [];
  }

  const data = await response.json();
  const items = Array.isArray(data) ? data : [];

  return items
    .map((entry) => {
    const name = String(
      entry.name ||
        entry.display_name?.split(",")?.[0] ||
        "Hotel",
    ).trim();
    const label = String(entry.display_name || name).trim();
    const latitude = Number(entry.lat);
    const longitude = Number(entry.lon);

      return {
      id: String(entry.place_id || `${name}-${latitude}-${longitude}`),
      name,
      label,
      latitude: Number.isFinite(latitude) ? latitude : null,
      longitude: Number.isFinite(longitude) ? longitude : null,
      providerLinks: buildProviderLinks(name, label),
      };
    });
}

async function searchHotels(query) {
  const token = process.env.MAPBOX_ACCESS_TOKEN;
  const cleanQuery = normalize(query);

  if (!token) {
    throw new Error("MAPBOX_ACCESS_TOKEN is missing in backend environment.");
  }

  if (cleanQuery.length < 2) {
    return [];
  }

  const center = await resolveQueryCenter(cleanQuery, token);
  const mapboxHotels = await fetchMapboxHotels(cleanQuery, token, center);

  if (mapboxHotels.length) {
    return mapboxHotels;
  }

  const nominatimHotels = await fetchNominatimHotels(cleanQuery);

  if (nominatimHotels.length) {
    return nominatimHotels;
  }

  // Last-resort fallback: still give booking-provider searches for the place.
  const fallbackLabel = `${cleanQuery}, Pakistan`;
  return [
    {
      id: `fallback-booking-${cleanQuery}`,
      name: `Hotels in ${cleanQuery}`,
      label: fallbackLabel,
      latitude: center?.latitude ?? null,
      longitude: center?.longitude ?? null,
      providerLinks: buildProviderLinks(`Hotels in ${cleanQuery}`, fallbackLabel),
    },
  ];
}

module.exports = {
  searchHotels,
};
