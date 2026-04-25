const {
  fetchWeatherSnapshotForDestination,
  getHourlyWeatherForTime,
} = require("./weather");
const { fetchRoutePreview } = require("./route");
const { searchHotels } = require("./stays");
const {
  createReceipt,
  fetchCommunityEvidence,
} = require("./analysis-community-evidence");
const {
  parseItineraryItems,
  inferConstraints,
  isTravelSegment,
} = require("./analysis-itinerary");

function buildRouteRisk(routePreview, weatherSnapshot, itineraryItems) {
  if (!routePreview) {
    return null;
  }

  const riskyTravelWindows = itineraryItems
    .filter((item) => item.time && isTravelSegment(item))
    .map((item) => {
      const hourlyWeather = getHourlyWeatherForTime(weatherSnapshot?.hourly || [], item.time);
      const chanceOfRain =
        hourlyWeather?.chanceOfRain ?? weatherSnapshot?.precipitationProbabilityMax ?? 0;
      const chanceOfSnow =
        hourlyWeather?.chanceOfSnow ?? weatherSnapshot?.chanceOfSnow ?? 0;

      return {
        item,
        hourlyWeather,
        severe: chanceOfRain >= 60 || chanceOfSnow >= 40,
        chanceOfRain,
        chanceOfSnow,
      };
    })
    .filter((entry) => entry.severe);

  const primaryDuration = routePreview.primaryRoute?.durationMinutes ?? null;
  const bestAlternate = routePreview.alternateRoutes?.[0] || null;

  return {
    primaryDuration,
    bestAlternate,
    riskyTravelWindows,
    hasSaferAlternate:
      Boolean(bestAlternate) &&
      riskyTravelWindows.length > 0 &&
      (bestAlternate.durationMinutes ?? Infinity) <= (primaryDuration ?? 0) + 90,
  };
}

function buildItemAnalysis(items, payload, weatherSnapshot, routeRisk) {
  const weatherRisk = weatherSnapshot?.risk?.level || "unknown";

  return items.map((item) => {
    const reasons = [];
    let status = "safe";
    const actions = [];
    const hourlyWeather = getHourlyWeatherForTime(weatherSnapshot?.hourly || [], item.time);
    const chanceOfRain = hourlyWeather?.chanceOfRain ?? weatherSnapshot?.precipitationProbabilityMax ?? 0;
    const chanceOfSnow = hourlyWeather?.chanceOfSnow ?? weatherSnapshot?.chanceOfSnow ?? 0;
    const hourlyCondition = hourlyWeather?.conditionLabel || weatherSnapshot?.conditionLabel;
    const hourlyTemp = hourlyWeather?.temperature;
    const highExposureWindow = chanceOfRain >= 60 || chanceOfSnow >= 40;

    if (/hike|trek|trail|mountain|meadows|viewpoint/.test(item.normalized)) {
      status = highExposureWindow || weatherRisk === "high" ? "risky" : "monitor";
      reasons.push(
        weatherSnapshot
          ? hourlyWeather
            ? `At ${item.time?.label || "this time"}, the live forecast for ${weatherSnapshot.locationLabel} shows ${hourlyCondition?.toLowerCase()} around ${hourlyTemp ?? "-"}°C with ${chanceOfRain}% rain chance${chanceOfSnow ? ` and ${chanceOfSnow}% snow chance` : ""}.`
            : `Live forecast for ${weatherSnapshot.date} in ${weatherSnapshot.locationLabel} shows ${weatherSnapshot.conditionLabel.toLowerCase()} with ${weatherSnapshot.precipitationProbabilityMax ?? 0}% precipitation probability.`
          : "This segment is exposed to weather shifts and route conditions.",
      );
      actions.push(
        highExposureWindow || weatherRisk === "high"
          ? "Move this activity to the driest available window or replace it with a lower-exposure stop."
          : "Reconfirm this activity on the same day using live conditions.",
      );
      actions.push(
        "Keep a lower-exposure fallback stop ready before committing to the route.",
      );
    }

    if (/jeep|bridge|road|pass|valley|depart|transfer|drive|car|bus/.test(item.normalized)) {
      status =
        status === "risky" || highExposureWindow || weatherRisk === "high"
          ? "risky"
          : "monitor";
      reasons.push(
        weatherRisk === "high"
          ? "This route leg is more fragile because current weather can degrade checkpoint access and road continuity."
          : "This segment depends on checkpoint access and local transport continuity.",
      );
      actions.push("Verify route status before departure from the previous stop.");
      if (routeRisk?.bestAlternate && (highExposureWindow || weatherRisk === "high")) {
        actions.push(
          `A live alternate route is available. It currently takes about ${routeRisk.bestAlternate.durationMinutes} minutes.`,
        );
      }
    }

    if (item.time && item.time.hour >= 20) {
      status = "risky";
      reasons.push(
        "Late movement reduces contingency options and can increase safety risk.",
      );
      actions.push("Bring this movement earlier or attach it to an indoor fallback.");
    }

    if (payload.priorities?.includes("safety") && status === "monitor") {
      status = "risky";
      reasons.push(
        "Safety-first mode raises caution on uncertain route-dependent segments.",
      );
    }

    if (payload.priorities?.includes("comfort") && /market|road|jeep/.test(item.normalized)) {
      actions.push("Consider a rest buffer after this segment to reduce fatigue.");
    }

    if (
      payload.priorities?.includes("budget") &&
      /jeep|transfer|private|taxi|flight|charter/.test(item.normalized)
    ) {
      actions.push(
        "Budget mode: validate pricing and availability for this paid segment before locking the day.",
      );
    }

    if (status === "safe") {
      reasons.push(
        "This segment appears operationally stable based on the current structured checks.",
      );
      actions.push("Keep this segment, but confirm live conditions on the same day.");
    }

    return {
      id: item.id,
      timeLabel: item.time?.label || `Item ${item.id.replace("item-", "")}`,
      line: item.raw,
      status,
      hourlyWeather,
      reasons,
      recommendedAction: actions[0],
      actions,
    };
  });
}

function buildConflicts(payload, constraints, itemAnalysis, weatherSnapshot, routeRisk) {
  const conflicts = [];
  const riskyItems = itemAnalysis.filter((item) => item.status === "risky");
  const lateRisk = riskyItems.find((item) =>
    item.reasons.some((reason) => reason.includes("Late movement")),
  );
  const outdoorRisk = riskyItems.find((item) =>
    item.reasons.some((reason) => reason.includes("weather shifts")),
  );
  const routeFragilityItem = itemAnalysis.find((item) =>
    item.reasons.some((reason) => reason.includes("checkpoint access")),
  );

  if (constraints.weatherExposure && outdoorRisk) {
    // Evidence for weather exposure is primarily OpenWeatherMap, but we can also
    // enrich it with destination-specific traveler signals.
    const weatherReceipt = payload?.communityEvidence?.weather || null;
    conflicts.push({
      id: "weather-risk",
      severity: weatherSnapshot?.risk?.level === "high" ? "high" : "medium",
      label: "Weather exposure on a route-dependent activity",
      summary: weatherSnapshot
        ? `${outdoorRisk.timeLabel} is sensitive because the live forecast for ${weatherSnapshot.locationLabel} shows ${weatherSnapshot.conditionLabel.toLowerCase()} with up to ${weatherSnapshot.precipitationProbabilityMax ?? 0}% precipitation probability.`
        : `${outdoorRisk.timeLabel} is likely to be the first segment affected if conditions become unstable.`,
      impact: weatherSnapshot
        ? `Ramble recommends revisiting "${outdoorRisk.line}" because forecasted precipitation and wind can break the exposed segment.`
        : `Ramble recommends revisiting "${outdoorRisk.line}" before the user commits to the exposed segment.`,
      receipt: createReceipt(
        "Live OpenWeatherMap forecast",
        "official bulletin",
        weatherSnapshot
          ? `Forecast for ${weatherSnapshot.locationLabel} on ${weatherSnapshot.date}: ${weatherSnapshot.conditionLabel}, ${weatherSnapshot.temperatureMin ?? "-"} to ${weatherSnapshot.temperatureMax ?? "-"}°C, wind up to ${weatherSnapshot.windSpeedMax ?? "-"} km/h.${weatherReceipt ? ` Traveler signal: ${weatherReceipt.detail}` : ""}`
          : `Heavy rain and low-visibility checks should be verified before committing to exposed segments.${weatherReceipt ? ` Traveler signal: ${weatherReceipt.detail}` : ""}`,
        weatherReceipt?.url || weatherSnapshot?.sourceUrl || "https://openweathermap.org/api",
      ),
    });
  }

  if (constraints.lateTravel && lateRisk) {
    const timingReceipt = payload?.communityEvidence?.general || null;
    conflicts.push({
      id: "late-window",
      severity: "medium",
      label: "Late travel window reduces safety margin",
      summary: `${lateRisk.timeLabel} introduces a weak fallback window because this movement happens late in the day.`,
      impact: `If "${lateRisk.line}" slips further, the user may lose transport, visibility, or backup choices.`,
      receipt: createReceipt(
        "Timing feasibility rule (MVP heuristic)",
        "analysis:timing",
        "Ramble flags late routing in geo-fenced mountain scenarios as a trust and contingency issue.",
        timingReceipt?.url || "/stress-test",
      ),
    });
  }

  if (constraints.closureRisk && routeFragilityItem) {
    const roadsReceipt = payload?.communityEvidence?.roads || payload?.communityEvidence?.general || null;
    conflicts.push({
      id: "route-fragility",
      severity: "medium",
      label: "Route depends on closure-prone checkpoints",
      summary: `${routeFragilityItem.timeLabel} depends on a route leg that should be revalidated close to departure.`,
      impact: `If "${routeFragilityItem.line}" fails, later itinerary items can collapse in sequence.`,
      receipt: createReceipt(
        roadsReceipt?.title || "Closure-prone checkpoint risk",
        roadsReceipt?.sourceType || "analysis:route-fragility",
        roadsReceipt?.detail || "Hyper-local routing requires same-day cross-check against recent local updates.",
        roadsReceipt?.url || "/community",
      ),
    });
  }

  if (routeRisk?.riskyTravelWindows?.length) {
    const firstRouteWindow = routeRisk.riskyTravelWindows[0];
    const weatherReceipt = payload?.communityEvidence?.weather || null;
    conflicts.push({
      id: "route-weather-window",
      severity: "high",
      label: "Severe weather overlaps active travel time",
      summary: `The movement window around ${firstRouteWindow.item.time.label} overlaps severe weather on a route-dependent segment.`,
      impact: routeRisk.hasSaferAlternate
        ? `Ramble found an alternate route that still works, but it may take about ${routeRisk.bestAlternate.durationMinutes} minutes.`
        : "Primary movement should be delayed or paused because the current route window is exposed.",
      receipt: createReceipt(
        "Route-time weather overlap",
        "combined signal",
        firstRouteWindow.hourlyWeather
          ? `At ${firstRouteWindow.item.time.label}, forecast shows ${firstRouteWindow.hourlyWeather.conditionLabel} with ${firstRouteWindow.chanceOfRain}% rain chance${firstRouteWindow.chanceOfSnow ? ` and ${firstRouteWindow.chanceOfSnow}% snow chance` : ""}.${weatherReceipt ? ` Traveler signal: ${weatherReceipt.detail}` : ""}`
          : `Travel timing overlaps the highest weather exposure window currently visible in the route plan.${weatherReceipt ? ` Traveler signal: ${weatherReceipt.detail}` : ""}`,
        weatherSnapshot?.sourceUrl || weatherReceipt?.url || "https://openweathermap.org/api",
      ),
    });
  }

  if (conflicts.length === 0) {
    const generalReceipt = payload?.communityEvidence?.general || null;
    conflicts.push({
      id: "uncertain-data",
      severity: "low",
      label: "Limited observable risk in the submitted plan",
      summary:
        "No strong stress signals were detected from the itinerary text alone, but live data is still required.",
      impact:
        "This is a low-confidence pass rather than a verified green light.",
      receipt: createReceipt(
        "Structured itinerary scan",
        "analysis:confidence",
        generalReceipt
          ? `No strong stress signals detected. Traveler signal for this region is available: ${generalReceipt.detail}`
          : "The current MVP uses itinerary text plus rule-based heuristics before deeper live integrations are added.",
        generalReceipt?.url || "/community",
      ),
    });
  }

  if (payload.priorities?.includes("safety")) {
    const safetyReceipt = payload?.communityEvidence?.safety || null;
    conflicts.unshift({
      id: "safety-buffer",
      severity: "high",
      label: "Safety-first mode tightened decision thresholds",
      summary:
        "Because safety is prioritized, Ramble is intentionally more conservative about uncertain windows.",
      impact:
        "Potentially feasible segments may still be flagged until stronger evidence is available.",
      receipt: createReceipt(
        safetyReceipt?.title || "Safety-first mode override",
        safetyReceipt?.sourceType || "analysis:safety-first",
        safetyReceipt?.detail || "Safety-priority mode raises the threshold for acceptable uncertainty.",
        safetyReceipt?.url || "/stress-test",
      ),
    });
  }

  return conflicts;
}

async function buildPivot(payload, constraints, itemAnalysis, weatherSnapshot, routeRisk) {
  const region = payload.region || "the selected region";
  const firstRiskyItem = itemAnalysis.find((item) => item.status === "risky");

  if (routeRisk?.riskyTravelWindows?.length) {
    const firstWindow = routeRisk.riskyTravelWindows[0];
    const alternateDelay = routeRisk?.bestAlternate
      ? Math.max(
          (routeRisk.bestAlternate.durationMinutes || 0) -
            (routeRisk.primaryDuration || 0),
          0,
        )
      : null;

    const stayQuery = String(payload.destination || weatherSnapshot?.destination || region || "").trim();

    // Only fetch stays when we intend to offer a fallback alternative.
    let resolvedStayOptions = [];
    if (stayQuery) {
      try {
        const hotels = await searchHotels(stayQuery);
        resolvedStayOptions = Array.isArray(hotels) ? hotels.slice(0, 3) : [];
      } catch {
        resolvedStayOptions = [];
      }
    }

    const pivotType = routeRisk.hasSaferAlternate ? "reroute" : "wait";
    const primaryActions = [
      routeRisk.hasSaferAlternate
        ? "Switch to the alternate route before departure from the current stop."
        : "Pause this movement and reassess the route when the severe window passes.",
      "Keep the rest of the itinerary flexible until the travel segment is confirmed safe.",
      "Recheck both route timing and weather before committing to exposed movement.",
    ];

    return {
      pivotType,
      title: `Rework the ${firstWindow.item.time.label} travel window`,
      summary: routeRisk.hasSaferAlternate
        ? `Severe weather overlaps "${firstWindow.item.line}". Ramble recommends switching to the currently available alternate route, which adds about ${alternateDelay} minutes but avoids the worst exposure window.`
        : `Severe weather overlaps "${firstWindow.item.line}". Ramble recommends holding movement and waiting for a safer window before continuing the route.`,
      confidence: "high",
      primaryAction: primaryActions,
      actions: primaryActions,
      recommendedAlternatives: {
        alternateRoute: routeRisk.hasSaferAlternate ? routeRisk.bestAlternate : null,
        stayOptions: pivotType === "reroute" || pivotType === "wait" ? resolvedStayOptions : [],
      },
      affiliatePrompt: routeRisk.hasSaferAlternate
        ? "View alternate route strategy"
        : "See nearby stay options",
    };
  }

  if (constraints.weatherExposure && firstRiskyItem) {
    const stayQuery = String(payload.destination || weatherSnapshot?.destination || region || "").trim();
    let resolvedStayOptions = [];
    if (stayQuery) {
      try {
        const hotels = await searchHotels(stayQuery);
        resolvedStayOptions = Array.isArray(hotels) ? hotels.slice(0, 3) : [];
      } catch {
        resolvedStayOptions = [];
      }
    }

    const primaryActions = [
      `Prioritize ${firstRiskyItem.timeLabel} as the decision checkpoint before later items.`,
      weatherSnapshot?.risk?.level === "high"
        ? "Shift exposed movement to the earliest feasible window or replace it with a lower-exposure stop."
        : "Shift exposed movement earlier in the day where possible.",
      "Attach one indoor, rest, or market stop as a fallback option on the same corridor.",
      "Re-check route status right before the previous transport segment ends.",
    ];

    const pivotType = "wait";
    return {
      pivotType,
      title: `Rework ${firstRiskyItem.timeLabel} before the trip starts`,
      summary: weatherSnapshot
        ? `The most fragile point is "${firstRiskyItem.line}". For ${weatherSnapshot.date}, ${weatherSnapshot.locationLabel} is forecasted for ${weatherSnapshot.conditionLabel.toLowerCase()} with up to ${weatherSnapshot.precipitationProbabilityMax ?? 0}% precipitation probability, so Ramble recommends shifting exposed movement and attaching a safer fallback stop.`
        : `The most fragile point is "${firstRiskyItem.line}". Ramble recommends moving it earlier, confirming route conditions close to departure, and attaching one safer fallback stop within ${region}.`,
      confidence: weatherSnapshot?.risk?.level === "high" ? "high" : "medium",
      primaryAction: primaryActions,
      actions: primaryActions,
      affiliatePrompt: "See alternate stay options",
      recommendedAlternatives: {
        alternateRoute: null,
        stayOptions: resolvedStayOptions,
      },
    };
  }

  return {
    pivotType: "proceed",
    title: "Keep the plan, but verify one hour before departure",
    summary:
      "The itinerary looks broadly viable, but it should still be checked against same-day travel conditions before committing.",
    confidence: "low",
    primaryAction: [
      "Confirm transport timing one hour before departure.",
      "Check the latest route and weather advisories.",
      "Keep a nearby fallback stop ready in case local conditions change.",
    ],
    actions: [
      "Confirm transport timing one hour before departure.",
      "Check the latest route and weather advisories.",
      "Keep a nearby fallback stop ready in case local conditions change.",
    ],
    recommendedAlternatives: {
      alternateRoute: null,
      stayOptions: [],
    },
    affiliatePrompt: "View flexible backup options",
  };
}

function buildLimitations(payload, conflicts) {
  return [
    "Live routing is now powered by Mapbox, but road closures, landslides, and hyper-local transport reliability are not yet live-fed.",
    "The weather layer is intentionally constrained to a short forecast window so the MVP remains stable on the free plan.",
    "The analysis is strongest for volatile mountain or route-constrained travel and weaker for generic city itineraries.",
    conflicts.length > 2 || payload.priorities?.includes("budget")
      ? "Budget and transport costs are inferred conceptually and not validated against live market prices yet."
      : "Cost optimization is not live yet and should be treated as directional only.",
  ];
}

async function analyzeItinerary(payload) {
  const itinerary = (payload.itinerary || "").trim();
  const region = payload.region || "Northern Pakistan";
  const origin = payload.origin?.trim() || "";
  const selectedOrigin = payload.selectedOrigin || null;
  const destination = payload.destination?.trim() || "";
  const selectedDestination = payload.selectedDestination || null;
  const tripTitle = payload.tripTitle?.trim() || "Untitled itinerary";
  const priorities = Array.isArray(payload.priorities) ? payload.priorities : [];
  const travelDate = payload.travelDate?.trim() || new Date().toISOString().slice(0, 10);
  const itineraryItems = parseItineraryItems(itinerary);
  let weatherSnapshot = null;
  let routePreview = null;
  let communityEvidence = {};

  if (
    !selectedOrigin ||
    typeof selectedOrigin.latitude !== "number" ||
    typeof selectedOrigin.longitude !== "number"
  ) {
    throw new Error(
      "Select an exact route origin from the dropdown before running the stress test.",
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

  try {
    routePreview = await fetchRoutePreview({
      origin: selectedOrigin,
      destination: selectedDestination,
      transportMode: payload.transportMode,
    });
  } catch (error) {
    routePreview = null;
  }

  try {
    weatherSnapshot = await fetchWeatherSnapshotForDestination({
      destination,
      region,
      travelDate,
      selectedDestination,
    });
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : String(error || "");
    const isAuthFailure = /401|invalid api key/i.test(rawMessage);
    weatherSnapshot = {
      destination,
      region,
      date: travelDate,
      requestedDate: travelDate,
      exactDateMatch: false,
      dateNotice: isAuthFailure
        ? null
        : "Extended forecast unavailable. Focusing on immediate 48-hour real-time pivots.",
      availableDates: [],
      locationLabel: destination || region,
      risk: {
        level: "unknown",
        summary: isAuthFailure
          ? "OpenWeatherMap returned 401 (invalid or inactive API key). Add OPENWEATHERMAP_API_KEY to backend/.env, confirm the key on openweathermap.org, wait until it activates (new keys can take up to a couple of hours), then restart the backend."
          : rawMessage || "Live weather could not be confirmed at analysis time.",
      },
      sourceUrl: isAuthFailure
        ? "https://openweathermap.org/faq#error401"
        : "https://openweathermap.org/api",
      conditionLabel: "Unavailable",
      precipitationProbabilityMax: null,
      precipitationSum: null,
      chanceOfSnow: null,
      windSpeedMax: null,
      temperatureMin: null,
      temperatureMax: null,
      provider: "OpenWeatherMap",
      planMode: "free-tier-safe",
      forecastWindowDays: 5,
      hourly: [],
    };
  }

  try {
    communityEvidence = await fetchCommunityEvidence({
      destination,
      region,
      priorities,
    });
  } catch (error) {
    communityEvidence = {};
  }

  const constraints = inferConstraints(itinerary, itineraryItems);
  const routeRisk = buildRouteRisk(routePreview, weatherSnapshot, itineraryItems);
  const itemAnalysis = buildItemAnalysis(
    itineraryItems,
    { ...payload, priorities },
    weatherSnapshot,
    routeRisk,
  );
  const conflicts = buildConflicts(
    { ...payload, priorities, communityEvidence },
    constraints,
    itemAnalysis,
    weatherSnapshot,
    routeRisk,
  );
  const pivot = await buildPivot(
    { ...payload, priorities },
    constraints,
    itemAnalysis,
    weatherSnapshot,
    routeRisk,
  );

  return {
    tripTitle,
    region,
    origin,
    destination,
    travelDate: weatherSnapshot?.date || travelDate,
    status: conflicts.some((item) => item.severity === "high")
      ? "needs-pivot"
      : "monitor",
    confidence: pivot.confidence,
    summary:
      conflicts[0]?.summary ||
      "Ramble completed a preliminary stress-test for the submitted itinerary.",
    originalItinerary: itinerary,
    itemAnalysis,
    priorities,
    conflicts,
    pivot,
    receipts: conflicts.map((item) => item.receipt),
    route: routePreview,
    weather: weatherSnapshot,
    limitations: buildLimitations({ ...payload, priorities }, conflicts),
    generatedAt: new Date().toISOString(),
  };
}

module.exports = {
  analyzeItinerary,
};
