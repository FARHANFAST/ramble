/**
 * Itinerary line parsing and lightweight constraint inference.
 */

function normalizeTimeAmPm(line) {
  const match = line.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i);

  if (!match) {
    return null;
  }

  let hours = Number(match[1]);
  const minutes = Number(match[2] || "0");
  const meridiem = match[3].toLowerCase();

  if (meridiem === "pm" && hours !== 12) {
    hours += 12;
  }

  if (meridiem === "am" && hours === 12) {
    hours = 0;
  }

  return {
    label: `${match[1]}:${String(minutes).padStart(2, "0")} ${meridiem.toUpperCase()}`,
    hour: hours,
    minutes,
  };
}

/**
 * 24-hour times like 14:30, 09:00, or 14.30 (must not be followed by am/pm on same token).
 */
function normalizeTime24h(line) {
  const match = line.match(/\b(\d{1,2})[:.](\d{2})\b/i);
  if (!match) {
    return null;
  }

  const tail = line.slice(match.index + match[0].length).trimStart();
  if (/^am\b|^pm\b/i.test(tail)) {
    return null;
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return null;
  }
  if (hours > 23 || minutes > 59) {
    return null;
  }

  const label = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  return {
    label,
    hour: hours,
    minutes,
  };
}

function normalizeTime(line) {
  const ampm = normalizeTimeAmPm(line);
  if (ampm) {
    return ampm;
  }
  return normalizeTime24h(line);
}

function parseItineraryItems(itinerary) {
  return itinerary
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => ({
      id: `item-${index + 1}`,
      raw: line,
      time: normalizeTime(line),
      normalized: line.toLowerCase(),
    }));
}

function inferConstraints(itinerary, itineraryItems) {
  const normalized = itinerary.toLowerCase();

  return {
    weatherExposure:
      /hike|trek|trail|mountain|meadows|viewpoint|jeep|road trip|pass/.test(
        normalized,
      ),
    lateTravel:
      /night|late/.test(normalized) ||
      itineraryItems.some((item) => item.time && item.time.hour >= 20),
    closureRisk: /pass|meadows|bridge|road|valley|jeep/.test(normalized),
    indoorFallback:
      /cafe|museum|hotel|market|fort|restaurant|guest house/.test(normalized),
  };
}

function isTravelSegment(item) {
  return /depart|drive|road|route|transfer|jeep|bus|car|bridge|pass|track|trail|hike|walk/.test(
    item.normalized,
  );
}

module.exports = {
  normalizeTime,
  parseItineraryItems,
  inferConstraints,
  isTravelSegment,
};
