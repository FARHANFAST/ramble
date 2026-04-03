const {
  fetchOpenWeatherForecastRaw,
  buildDailyForecastSummaries,
} = require("./weather");
const { getDestinationAnchors, pickCycle } = require("./destination-anchors");
const { fetchNearbyPois, mergeDynamicPois } = require("./nearby-pois");

const MAX_TRIP_DAYS = 14;
const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

function normalizeStartDate(value) {
  const candidate = String(value || "").trim();
  const fallback = new Date().toISOString().slice(0, 10);
  if (!candidate) {
    return fallback;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(candidate)) {
    throw new Error("travelStartDate must be YYYY-MM-DD.");
  }
  return candidate;
}

function addDaysYyyyMmDd(isoDate, daysToAdd) {
  const base = new Date(`${isoDate}T12:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + daysToAdd);
  return base.toISOString().slice(0, 10);
}

function sliceSummariesForTrip(dailySummaries, startDate, tripDays) {
  const out = [];
  for (let i = 0; i < tripDays; i += 1) {
    const target = addDaysYyyyMmDd(startDate, i);
    const hit =
      dailySummaries.find((row) => row.date === target) ||
      dailySummaries[i] ||
      dailySummaries[dailySummaries.length - 1];
    if (hit) {
      out.push({ ...hit, labelDate: target });
    }
  }
  return out;
}

function formatWeatherBlockForPrompt(rows) {
  if (!rows.length) {
    return "Weather context unavailable for this request.";
  }
  return rows
    .map((row, idx) => {
      const d = row.labelDate || row.date;
      return [
        `Day ${idx + 1} (${d}):`,
        `  • ${row.conditionLabel}`,
        `  • Temp ~${row.temperatureMin ?? "?"}–${row.temperatureMax ?? "?"}°C`,
        `  • Max rain probability ~${row.precipitationProbabilityMax ?? "?"}%`,
        `  • Max wind ~${row.windSpeedMaxKph ?? "?"} km/h`,
        `  • Suggested outdoor window from forecast: ${row.bestOutdoorWindowHint}`,
      ].join("\n");
    })
    .join("\n\n");
}

function buildHeuristicItinerary({
  destination,
  tripDays,
  travelStartDate,
  perDayWeather,
  transportMode,
  anchors,
}) {
  const lines = [];
  const transport = transportMode || "Mixed itinerary";

  for (let d = 0; d < tripDays; d += 1) {
    const dayDate = addDaysYyyyMmDd(travelStartDate, d);
    const wx = perDayWeather[d] || perDayWeather[perDayWeather.length - 1];
    const rain = wx?.precipitationProbabilityMax ?? 0;
    const heavyRain = rain >= 55;

    const att1 = pickCycle(anchors.attractions, d);
    const att2 = pickCycle(anchors.attractions, d + 2);
    const att3 = pickCycle(anchors.attractions, d + 4);
    const lunchSpot = pickCycle(anchors.dining, d);
    const dinnerSpot = pickCycle(anchors.dining, d + 1);
    const neigh = pickCycle(anchors.neighborhoods, d);
    const indoor = pickCycle(anchors.indoorRainy, d);

    lines.push(
      `--- Day ${d + 1} (${dayDate}) — ${destination} (${anchors.label}) ---`,
    );
    if (wx) {
      lines.push(
        `Weather (forecast): ${wx.conditionLabel}. Rain risk up to ~${wx.precipitationProbabilityMax ?? "?"}%. Prefer outdoor segments: ${wx.bestOutdoorWindowHint}.`,
      );
    }
    lines.push(
      `7:30 AM - Breakfast near ${neigh} or your hotel (typical cafés ~7:00–10:30 AM — verify locally).`,
    );
    if (heavyRain) {
      lines.push(
        `9:00 AM - Rain likely: start with ${indoor}, then reassess outdoors. ${anchors.morningNote}`,
      );
      lines.push(`12:30 PM - Lunch at ${lunchSpot} (verify hours).`);
      lines.push(
        `2:30 PM - If skies improve: ${att2}; otherwise add another indoor stop or rest at the hotel.`,
      );
    } else {
      lines.push(`9:00 AM - ${att1}. ${anchors.morningNote}`);
      lines.push(`12:30 PM - Lunch at ${lunchSpot} (verify hours).`);
      lines.push(
        `2:30 PM - ${att2}; short walk through ${neigh} bazaar or streets.`,
      );
    }
    lines.push(`4:30 PM - ${att3} (light permitting) or tea break before evening.`);
    lines.push(
      `6:00 PM - Return toward stay; ${transport.toLowerCase().includes("jeep") ? "confirm jeep/road timing" : "check traffic and light"}.`,
    );
    lines.push(`8:00 PM - Dinner at ${dinnerSpot} (verify kitchen hours).`);
    lines.push("");
  }

  lines.push(
    "Notes: Named stops are real public places; hours, tickets, and roads still need same-day verification. Ramble will stress-test this draft when you run analysis.",
  );

  return lines.join("\n").trim();
}

function formatAnchorsForPrompt(anchors, { osmNote } = {}) {
  return [
    `Area: ${anchors.label}`,
    osmNote ? `DATA: ${osmNote}` : null,
    `NAMED ATTRACTIONS / VIEWPOINTS (schedule by name; first names are usually closest from OSM when available): ${anchors.attractions.join("; ")}`,
    `NAMED DINING (use for meals): ${anchors.dining.join("; ")}`,
    `NEIGHBORHOODS: ${anchors.neighborhoods.join("; ")}`,
    `IF RAIN IS HIGH, PREFER (by name): ${anchors.indoorRainy.join("; ")}`,
    `LOGISTICS: ${anchors.morningNote}`,
  ]
    .filter(Boolean)
    .join("\n");
}

async function generateWithOpenAI({
  destination,
  region,
  tripDays,
  travelStartDate,
  priorities,
  transportMode,
  weatherPromptBlock,
  anchors,
  osmPromptNote = "",
}) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return null;
  }

  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  const system = [
    "You are an expert travel planner for Pakistan (cities, valleys, and mountain routes).",
    "Output a single plain-text itinerary only.",
    "Each non-empty line must start with a time like \"8:00 AM - \" or \"2:30 PM - \" (12-hour clock).",
    `Day headers must look like: --- Day 2 (YYYY-MM-DD) — ${destination} (${anchors.label}) ---`,
    "Use the weather block to place outdoor segments in drier windows; move museums, covered bazaars, or malls into high-rain windows.",
    "For every meal and activity, name a SPECIFIC place from the anchor lists below (or an equally specific real venue in that city).",
    "Do NOT use vague phrases like “main viewpoint”, “local café”, “cultural site”, or “market” without a proper name.",
    "Each day must include at least four timed lines that mention distinct named places.",
    "Add “(verify hours)” or “(verify locally)” where timing might vary.",
    "Never claim live road closures or gate times—say verify.",
  ].join(" ");

  const user = [
    `Destination: ${destination}`,
    `Region: ${region}`,
    `Trip length: ${tripDays} day(s)`,
    `Start date: ${travelStartDate}`,
    `Transport mode: ${transportMode || "Mixed itinerary"}`,
    `Priorities: ${Array.isArray(priorities) && priorities.length ? priorities.join(", ") : "general safety"}`,
    "",
    "NAMED PLACES (mandatory reference — distribute across days):",
    formatAnchorsForPrompt(anchors, { osmNote: osmPromptNote }),
    "",
    "Weather forecast (OpenWeatherMap, multi-day where available):",
    weatherPromptBlock,
  ].join("\n");

  const response = await fetch(OPENAI_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.65,
      max_tokens: 2800,
    }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const msg = data?.error?.message || response.statusText || String(response.status);
    throw new Error(`OpenAI: ${msg}`);
  }

  const text = data.choices?.[0]?.message?.content?.trim();
  return text || null;
}

/**
 * @param {object} payload
 * @returns {Promise<{ itinerary: string, source: string, generationNotes: string, weatherSummary: object[] }>}
 */
async function generateItineraryPlan(payload) {
  const destination = String(payload.destination || "").trim();
  const region = String(payload.region || "All Pakistan").trim() || "All Pakistan";
  const selectedDestination = payload.selectedDestination || null;
  const tripDaysRaw = Number(payload.tripDays);
  const tripDays = Number.isFinite(tripDaysRaw)
    ? Math.min(MAX_TRIP_DAYS, Math.max(1, Math.floor(tripDaysRaw)))
    : 3;
  const travelStartDate = normalizeStartDate(payload.travelStartDate || payload.travelDate);
  const priorities = Array.isArray(payload.priorities) ? payload.priorities : [];
  const transportMode = String(payload.transportMode || "Mixed itinerary").trim();

  if (!destination) {
    throw new Error("destination is required.");
  }

  if (
    !selectedDestination ||
    typeof selectedDestination.latitude !== "number" ||
    typeof selectedDestination.longitude !== "number"
  ) {
    throw new Error(
      "Select an exact destination from the search so Ramble can ground weather and timing.",
    );
  }

  let dailySummaries = [];
  let weatherError = null;

  try {
    const { list, timezoneSeconds } = await fetchOpenWeatherForecastRaw(
      selectedDestination.latitude,
      selectedDestination.longitude,
    );
    dailySummaries = buildDailyForecastSummaries(list, timezoneSeconds);
  } catch (e) {
    weatherError = e instanceof Error ? e.message : String(e);
  }

  const perDayWeather = sliceSummariesForTrip(
    dailySummaries,
    travelStartDate,
    tripDays,
  );
  const weatherPromptBlock = weatherError
    ? `Weather unavailable: ${weatherError}.`
    : formatWeatherBlockForPrompt(perDayWeather);

  let anchors = getDestinationAnchors(
    destination,
    region,
    selectedDestination?.label || "",
  );

  let osmPoiCount = 0;
  let osmPromptNote = "";
  try {
    const pois = await fetchNearbyPois(
      selectedDestination.latitude,
      selectedDestination.longitude,
    );
    osmPoiCount =
      pois.viewpoints.length + pois.attractions.length + pois.dining.length;
    if (osmPoiCount > 0) {
      anchors = mergeDynamicPois(anchors, pois);
      osmPromptNote = `Nearby OpenStreetMap POIs merged (${osmPoiCount} named features within ~${Math.round(22)} km / dining ~${Math.round(12)} km). Prefer these names first.`;
    }
  } catch (poiErr) {
    osmPromptNote = `OSM POI lookup unavailable (${poiErr instanceof Error ? poiErr.message : String(poiErr)}); using curated anchors only.`;
  }

  let notes = weatherError
    ? `Weather context missing (${weatherError}).`
    : "Weather context from OpenWeatherMap (5-day / 3-hour forecast windows).";

  notes += ` Named stops matched to “${anchors.label}”.`;
  if (osmPoiCount > 0) {
    notes += ` Includes ${osmPoiCount} nearby place names from OpenStreetMap (merged with curated fallbacks).`;
  }

  let source = "heuristic";
  let itinerary = buildHeuristicItinerary({
    destination,
    tripDays,
    travelStartDate,
    perDayWeather,
    transportMode,
    anchors,
  });

  if (process.env.OPENAI_API_KEY) {
    try {
      const aiText = await generateWithOpenAI({
        destination,
        region,
        tripDays,
        travelStartDate,
        priorities,
        transportMode,
        weatherPromptBlock,
        anchors,
        osmPromptNote,
      });
      if (aiText && aiText.length > 80) {
        itinerary = aiText;
        source = "openai";
        notes = weatherError
          ? `${notes} Draft produced by OpenAI (${process.env.OPENAI_MODEL || "gpt-4o-mini"}).`
          : `Draft produced by OpenAI (${process.env.OPENAI_MODEL || "gpt-4o-mini"}) using live forecast summaries.`;
      }
    } catch (aiErr) {
      notes += ` OpenAI failed (${aiErr instanceof Error ? aiErr.message : String(aiErr)}); used built-in template instead.`;
    }
  } else {
    notes +=
      " Set OPENAI_API_KEY in env for richer AI drafts; otherwise Ramble uses a deterministic template.";
  }

  return {
    itinerary,
    source,
    generationNotes: notes.trim(),
    weatherSummary: perDayWeather,
    tripDays,
    travelStartDate,
    destination,
    region,
  };
}

module.exports = {
  generateItineraryPlan,
};
