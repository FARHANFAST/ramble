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

function normalizeText(value) {
  return String(value || "").toLowerCase();
}

function estimateEffortLevel(placeName) {
  const text = normalizeText(placeName);
  if (!text) {
    return "medium";
  }
  const fullDaySignals = [
    "trek",
    "trail",
    "pass",
    "top",
    "glacier",
    "meadows",
    "meadow",
    "base camp",
    "khunjerab",
    "deosai",
    "fairy meadows",
    "ansoo",
    "saif-ul-malook",
    "saif ul malook",
    "babusar",
  ];
  if (fullDaySignals.some((k) => text.includes(k))) {
    return "full-day";
  }
  const lightSignals = ["bazaar", "museum", "gallery", "village", "food", "mall", "mosque"];
  if (lightSignals.some((k) => text.includes(k))) {
    return "light";
  }
  return "medium";
}

function dedupeList(values) {
  const seen = new Set();
  const out = [];
  for (const value of values || []) {
    const item = String(value || "").trim();
    if (!item) {
      continue;
    }
    const key = item.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    out.push(item);
  }
  return out;
}

function extractDaySections(itineraryText) {
  const lines = String(itineraryText || "").split("\n");
  const sections = [];
  let current = null;
  for (const raw of lines) {
    const line = String(raw || "").trim();
    if (!line) {
      continue;
    }
    if (line.startsWith("--- Day ")) {
      current = { header: line, body: [] };
      sections.push(current);
      continue;
    }
    if (!current) {
      continue;
    }
    current.body.push(line);
  }
  return sections;
}

function validateItineraryRealism(itineraryText) {
  const sections = extractDaySections(itineraryText);
  for (const section of sections) {
    if (section.header.includes("Transit:") || section.header.includes("Return:")) {
      continue;
    }
    let highEffortMentions = 0;
    for (const line of section.body) {
      if (!line.includes(" - ")) {
        continue;
      }
      const detail = line.split(" - ").slice(1).join(" - ");
      if (estimateEffortLevel(detail) === "full-day") {
        highEffortMentions += 1;
      }
    }
    if (highEffortMentions > 1) {
      return {
        ok: false,
        reason: `Detected ${highEffortMentions} high-effort excursions in one day (${section.header}).`,
      };
    }
  }
  return { ok: true, reason: "" };
}

function pickByDayPool(list, dayIndex) {
  if (!list.length) {
    return "";
  }
  return list[dayIndex % list.length];
}

function pickNonRepeatingByDay(list, dayIndex, previousValue) {
  if (!list.length) {
    return "";
  }
  for (let i = 0; i < list.length; i += 1) {
    const candidate = list[(dayIndex + i) % list.length];
    if (!previousValue || String(candidate).toLowerCase() !== String(previousValue).toLowerCase()) {
      return candidate;
    }
  }
  return list[dayIndex % list.length];
}

function parseRouteSegments(rawText) {
  const normalized = String(rawText || "")
    .replace(/[–—]/g, " to ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) {
    return [];
  }
  return normalized
    .split(/\s+to\s+/i)
    .map((s) => s.replace(/^[-:,.\s]+|[-:,.\s]+$/g, "").trim())
    .filter(Boolean);
}

function parseRoughDayPlan(roughDayPlan, tripDays) {
  const rawLines = String(roughDayPlan || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!rawLines.length) {
    return [];
  }

  const out = Array.from({ length: tripDays }, () => null);
  let sequentialIndex = 0;

  for (const line of rawLines) {
    const dayMatch = line.match(/^day\s*(\d+)\s*[:\-]?\s*(.+)$/i);
    const body = dayMatch ? dayMatch[2] : line;
    const segments = parseRouteSegments(body);
    if (segments.length < 2) {
      continue;
    }

    const route = {
      raw: body,
      start: segments[0],
      end: segments[segments.length - 1],
      via: segments.slice(1, -1),
    };

    if (dayMatch) {
      const idx = Number(dayMatch[1]) - 1;
      if (idx >= 0 && idx < tripDays) {
        out[idx] = route;
      }
      continue;
    }

    while (sequentialIndex < tripDays && out[sequentialIndex]) {
      sequentialIndex += 1;
    }
    if (sequentialIndex < tripDays) {
      out[sequentialIndex] = route;
      sequentialIndex += 1;
    }
  }

  return out;
}

function buildHeuristicItinerary({
  origin,
  selectedOrigin,
  selectedDestination,
  destination,
  tripDays,
  travelStartDate,
  perDayWeather,
  transportMode,
  anchors,
  transitStops = [],
  roughDayLegs = [],
}) {
  const lines = [];
  const transport = transportMode || "Mixed itinerary";
  const originLabel = selectedOrigin?.label || origin || "Current location";
  const destinationLabel = selectedDestination?.label || destination;
  const hasExactOrigin =
    selectedOrigin &&
    typeof selectedOrigin.latitude === "number" &&
    typeof selectedOrigin.longitude === "number";
  const hasTransitFrames = Boolean(hasExactOrigin && tripDays >= 2);
  const uniqueAttractions = dedupeList(anchors.attractions);
  const fullDayAttractions = uniqueAttractions.filter(
    (place) => estimateEffortLevel(place) === "full-day",
  );
  const mediumAttractions = uniqueAttractions.filter(
    (place) => estimateEffortLevel(place) === "medium",
  );
  const lightAttractions = uniqueAttractions.filter(
    (place) => estimateEffortLevel(place) === "light",
  );
  const activityPool = uniqueAttractions.length ? uniqueAttractions : [destination];
  const majorPool = dedupeList([
    ...fullDayAttractions,
    ...mediumAttractions,
    ...lightAttractions,
  ]);
  const transitPool = dedupeList([
    ...transitStops,
    ...lightAttractions,
    ...mediumAttractions,
  ]);
  let previousMajor = "";

  for (let d = 0; d < tripDays; d += 1) {
    const dayDate = addDaysYyyyMmDd(travelStartDate, d);
    const wx = perDayWeather[d] || perDayWeather[perDayWeather.length - 1];
    const rain = wx?.precipitationProbabilityMax ?? 0;
    const heavyRain = rain >= 55;
    const isFirstDay = d === 0;
    const isLastDay = d === tripDays - 1;
    const isOutboundTransitDay = hasTransitFrames && isFirstDay;
    const isReturnTransitDay = hasTransitFrames && isLastDay;
    const roughLeg = roughDayLegs[d] || null;
    const hasRoughTransit =
      roughLeg &&
      roughLeg.start &&
      roughLeg.end &&
      roughLeg.start.toLowerCase() !== roughLeg.end.toLowerCase();

    const att1 = pickCycle(activityPool, d);
    const att2 = pickCycle(activityPool, d + 2);
    const att3 = pickCycle(activityPool, d + 4);
    const lunchSpot = pickCycle(anchors.dining, d);
    const dinnerSpot = pickCycle(anchors.dining, d + 1);
    const neigh = pickCycle(anchors.neighborhoods, d);
    const indoor = pickCycle(anchors.indoorRainy, d);
    const middleDayIndex = hasTransitFrames ? d - 1 : d;
    const majorForDay = pickNonRepeatingByDay(
      majorPool.length ? majorPool : activityPool,
      Math.max(0, middleDayIndex),
      previousMajor,
    );
    const secondaryForDay = pickByDayPool(
      lightAttractions.length ? lightAttractions : mediumAttractions.length ? mediumAttractions : activityPool,
      Math.max(0, middleDayIndex + 1),
    );
    const isMajorFullDay = estimateEffortLevel(majorForDay) === "full-day";
    const transitFriendlyStop = pickByDayPool(
      transitPool.length ? transitPool : [neigh || destination],
      Math.max(0, middleDayIndex),
    );
    previousMajor = majorForDay;

    if (isOutboundTransitDay) {
      const transitStart = roughLeg?.start || originLabel;
      const transitEnd = roughLeg?.end || destination;
      lines.push(
        `--- Day ${d + 1} (${dayDate}) — Transit: ${transitStart} → ${transitEnd} ---`,
      );
      if (wx) {
        lines.push(
          `Weather advisory near destination: ${wx.conditionLabel}. Rain risk up to ~${wx.precipitationProbabilityMax ?? "?"}%.`,
        );
      }
      lines.push(`6:30 AM - Depart from ${transitStart} after confirming fuel/cash/network for highway segments.`);
      lines.push(
        `9:00 AM - Breakfast stop on route (e.g., Hazara corridor service area) and quick road-condition check.`,
      );
      lines.push(`12:30 PM - Lunch stop en route; keep buffer for mountain-road slowdowns.`);
      if (roughLeg?.via?.length) {
        lines.push(`2:00 PM - Planned pass-through corridor: ${roughLeg.via.join(" -> ")} (timing depends on road flow).`);
      }
      lines.push(
        `3:30 PM - Scenic break near ${transitFriendlyStop} if timing is safe; otherwise continue directly toward ${transitEnd}.`,
      );
      lines.push(
        `6:00 PM - Arrive in ${transitEnd || destinationLabel}, check in, and keep evening flexible for recovery and weather changes.`,
      );
      lines.push(`8:00 PM - Dinner near stay (e.g., ${dinnerSpot}) (verify kitchen hours).`);
      lines.push("");
      continue;
    }

    if (isReturnTransitDay) {
      const transitStart = roughLeg?.start || destination;
      const transitEnd = roughLeg?.end || originLabel;
      lines.push(
        `--- Day ${d + 1} (${dayDate}) — Return: ${transitStart} → ${transitEnd} ---`,
      );
      if (wx) {
        lines.push(
          `Morning weather advisory near departure point: ${wx.conditionLabel}. Rain risk up to ~${wx.precipitationProbabilityMax ?? "?"}%.`,
        );
      }
      lines.push(`7:00 AM - Breakfast and checkout in ${transitStart}; confirm return-road status before departure.`);
      lines.push(
        `8:30 AM - Depart toward ${transitEnd}. Keep weather and traffic contingency for route bottlenecks.`,
      );
      if (roughLeg?.via?.length) {
        lines.push(`11:00 AM - Planned pass-through corridor: ${roughLeg.via.join(" -> ")} (verify same-day conditions).`);
      }
      lines.push(`12:30 PM - Lunch stop on the highway corridor.`);
      lines.push(`3:30 PM - Tea/rest stop before final stretch.`);
      lines.push(`6:30 PM - Arrive back in ${transitEnd}; trip closeout and rest.`);
      lines.push("");
      continue;
    }

    if (hasRoughTransit) {
      const nextStart = roughDayLegs[d + 1]?.start || "";
      const shouldOvernightAtEnd =
        nextStart && nextStart.toLowerCase() === roughLeg.end.toLowerCase();
      const eveningBase = shouldOvernightAtEnd ? roughLeg.end : destination;
      lines.push(
        `--- Day ${d + 1} (${dayDate}) — Route focus: ${roughLeg.start} → ${roughLeg.end} ---`,
      );
      if (wx) {
        lines.push(
          `Weather advisory (forecast): ${wx.conditionLabel}. Rain risk up to ~${wx.precipitationProbabilityMax ?? "?"}%. Suggested safer window: ${wx.bestOutdoorWindowHint}.`,
        );
      }
      lines.push(
        `7:30 AM - Depart from ${roughLeg.start}; keep a realistic road-time buffer before first activity.`,
      );
      if (roughLeg.via?.length) {
        lines.push(`10:30 AM - Planned pass-through stops: ${roughLeg.via.join(" -> ")} (short stop windows).`);
      } else {
        lines.push(`10:30 AM - Short scenic/tea stop on corridor before main segment.`);
      }
      lines.push(`12:30 PM - Lunch break on route (verify hours).`);
      lines.push(
        `2:30 PM - Main destination block near ${roughLeg.end}: ${majorForDay}. Keep this as the primary activity window.`,
      );
      lines.push(`5:30 PM - Move toward ${eveningBase} for evening base and recovery.`);
      if (heavyRain) {
        lines.push(
          `Weather note: keep rain gear/backup indoor option (${indoor}) ready, but route sequence remains unchanged.`,
        );
      }
      lines.push(`8:00 PM - Dinner at ${dinnerSpot} (verify kitchen hours).`);
      lines.push("");
      continue;
    }

    lines.push(
      `--- Day ${d + 1} (${dayDate}) — ${destination} (${anchors.label}) ---`,
    );
    if (wx) {
      lines.push(
        `Weather advisory (forecast): ${wx.conditionLabel}. Rain risk up to ~${wx.precipitationProbabilityMax ?? "?"}%. Suggested safer window: ${wx.bestOutdoorWindowHint}.`,
      );
    }
    lines.push(
      `7:30 AM - Breakfast near ${neigh} or your hotel (typical cafés ~7:00–10:30 AM — verify locally).`,
    );
    if (isMajorFullDay) {
      lines.push(
        `8:30 AM - Primary excursion: ${majorForDay}. Treat this as the main block for the day and keep timing buffers. ${anchors.morningNote}`,
      );
      lines.push(`1:30 PM - Lunch near route/stop-point (verify hours) and reassess weather before continuing.`);
      lines.push(
        `4:30 PM - Return toward ${destination}; avoid adding another long-haul attraction on the same day.`,
      );
    } else {
      lines.push(`9:00 AM - ${majorForDay}. ${anchors.morningNote}`);
      lines.push(`12:30 PM - Lunch at ${lunchSpot} (verify hours).`);
      lines.push(
        `2:30 PM - ${secondaryForDay}; short walk through ${neigh} bazaar or streets.`,
      );
      lines.push(`4:30 PM - ${att3} (light permitting) or tea break before evening.`);
    }
    if (heavyRain) {
      lines.push(
        `Weather note: keep rain gear/backup indoor option (${indoor}) ready, but destination sequence remains unchanged.`,
      );
    }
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
  origin,
  selectedOrigin,
  selectedDestination,
  destination,
  region,
  tripDays,
  travelStartDate,
  priorities,
  transportMode,
  weatherPromptBlock,
  anchors,
  osmPromptNote = "",
  roughDayPlan = "",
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
    "Use the weather block as advisory context only. Keep the core place sequence and day allocation stable.",
    "Weather is advisory only: keep the core day sequence and place allocation stable; do not rewrite the itinerary around rain.",
    "For every meal and activity, name a SPECIFIC place from the anchor lists below (or an equally specific real venue in that city).",
    "Do NOT use vague phrases like “main viewpoint”, “local café”, “cultural site”, or “market” without a proper name.",
    "Each day must include at least four timed lines that mention distinct named places.",
    "Add “(verify hours)” or “(verify locally)” where timing might vary.",
    "Never claim live road closures or gate times—say verify.",
    "If an origin/current location is provided and tripDays >= 2: Day 1 must be outbound transit from origin to destination, and final day must be return transit from destination back to origin.",
    "Middle days should focus destination activities and avoid repeating the exact same set of places every day.",
    "Realism rule: do not schedule two long-haul/high-effort excursions on the same day.",
    "If an activity appears to be a trek, pass, top, glacier, high-altitude lake, or meadow excursion, treat it as the primary block of that day and pair only with light nearby activities.",
    "For mountain routes, include travel buffers and do not stack unrealistic same-day jumps.",
    "If rough daily route lines are provided, treat them as hard constraints for day-by-day direction, and elaborate each day with realistic timed stops.",
  ].join(" ");

  const user = [
    `Origin/current location: ${selectedOrigin?.label || origin || "Not provided"}`,
    `Destination label: ${selectedDestination?.label || destination}`,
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
    "",
    "Rough daily route hints (if provided, must be respected):",
    roughDayPlan || "None provided.",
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
  const origin = String(payload.origin || "").trim();
  const selectedOrigin = payload.selectedOrigin || null;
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
  const roughDayPlan = String(payload.roughDayPlan || "").trim();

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
  let transitStops = [];

  let osmPoiCount = 0;
  let originPoiCount = 0;
  let osmPromptNote = "";
  try {
    const pois = await fetchNearbyPois(
      selectedDestination.latitude,
      selectedDestination.longitude,
      {
        radiusTourismMeters: 80_000,
        radiusFoodMeters: 15_000,
      },
    );
    osmPoiCount =
      pois.viewpoints.length + pois.attractions.length + pois.dining.length;
    if (osmPoiCount > 0) {
      anchors = mergeDynamicPois(anchors, pois);
      osmPromptNote = `Nearby OpenStreetMap POIs merged (${osmPoiCount} named features within ~80 km / dining ~15 km). Prefer these names first.`;
    }
  } catch (poiErr) {
    osmPromptNote = `OSM POI lookup unavailable (${poiErr instanceof Error ? poiErr.message : String(poiErr)}); using curated anchors only.`;
  }

  if (
    selectedOrigin &&
    typeof selectedOrigin.latitude === "number" &&
    typeof selectedOrigin.longitude === "number"
  ) {
    try {
      const originPois = await fetchNearbyPois(
        selectedOrigin.latitude,
        selectedOrigin.longitude,
        {
          radiusTourismMeters: 80_000,
          radiusFoodMeters: 15_000,
        },
      );
      transitStops = dedupeList([
        ...(originPois.viewpoints || []),
        ...(originPois.attractions || []),
      ]).slice(0, 14);
      originPoiCount = transitStops.length;
    } catch {
      transitStops = [];
    }
  }

  let notes = weatherError
    ? `Weather context missing (${weatherError}).`
    : "Weather context from OpenWeatherMap (5-day / 3-hour forecast windows).";

  notes += ` Named stops matched to “${anchors.label}”.`;
  if (osmPoiCount > 0) {
    notes += ` Includes ${osmPoiCount} nearby place names from OpenStreetMap (merged with curated fallbacks).`;
  }
  if (originPoiCount > 0) {
    notes += ` Transit context also includes ${originPoiCount} origin-side attraction names.`;
  }

  let source = "heuristic";
  const roughDayLegs = parseRoughDayPlan(roughDayPlan, tripDays);
  let itinerary = buildHeuristicItinerary({
    origin,
    selectedOrigin,
    selectedDestination,
    destination,
    tripDays,
    travelStartDate,
    perDayWeather,
    transportMode,
    anchors,
    transitStops,
    roughDayLegs,
  });

  if (process.env.OPENAI_API_KEY) {
    try {
      const aiText = await generateWithOpenAI({
        origin,
        selectedOrigin,
        selectedDestination,
        destination,
        region,
        tripDays,
        travelStartDate,
        priorities,
        transportMode,
        weatherPromptBlock,
        anchors,
        osmPromptNote,
        roughDayPlan,
      });
      if (aiText && aiText.length > 80) {
        const validation = validateItineraryRealism(aiText);
        if (validation.ok) {
          itinerary = aiText;
          source = "openai";
          notes = weatherError
            ? `${notes} Draft produced by OpenAI (${process.env.OPENAI_MODEL || "gpt-4o-mini"}).`
            : `Draft produced by OpenAI (${process.env.OPENAI_MODEL || "gpt-4o-mini"}) using live forecast summaries.`;
        } else {
          notes += ` OpenAI draft rejected (${validation.reason}); used deterministic itinerary for realism.`;
        }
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
