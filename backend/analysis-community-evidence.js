const { getCommunityThreadsCollection } = require("./db");

function createReceipt(title, sourceType, detail, url) {
  return {
    title,
    sourceType,
    detail,
    url,
  };
}

function normalizeTokenText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildSearchTokens(...values) {
  const tokens = values
    .map((v) => normalizeTokenText(v))
    .join(" ")
    .split(" ")
    .map((t) => t.trim())
    .filter(Boolean)
    .filter((t) => t.length >= 3);

  return Array.from(new Set(tokens)).slice(0, 6);
}

async function fetchCommunityEvidence({ destination, region, priorities }) {
  const threadsCollection = await getCommunityThreadsCollection();

  const tokens = buildSearchTokens(destination, region);
  const placeQuery = tokens.length
    ? {
        $or: tokens.map((token) => ({
          placeLabel: { $regex: token, $options: "i" },
        })),
      }
    : {};

  const wantSafety = Array.isArray(priorities) && priorities.includes("safety");
  const wantWeather = Array.isArray(priorities) && priorities.includes("weather");
  const wantBudget = Array.isArray(priorities) && priorities.includes("budget");
  const wantComfort = Array.isArray(priorities) && priorities.includes("comfort");

  const desiredCategories = [
    wantSafety ? "safety" : null,
    wantWeather ? "weather" : null,
    "roads",
    wantBudget || wantComfort ? "stays" : null,
    "general",
  ].filter(Boolean);

  const sort = { latestMessageAt: -1, updatedAt: -1 };
  const resultsByCategory = {};

  for (const category of desiredCategories) {
    const queryWithPlace = {
      category,
      ...placeQuery,
    };

    let thread =
      (await threadsCollection
        .find(queryWithPlace)
        .sort(sort)
        .limit(1)
        .toArray())?.[0] || null;

    if (!thread) {
      thread =
        (await threadsCollection
          .find({ category })
          .sort(sort)
          .limit(1)
          .toArray())?.[0] || null;
    }

    if (!thread) continue;

    const threadId = String(thread._id);
    const latest = String(thread.latestMessagePreview || "").trim();
    const placeLabel = String(thread.placeLabel || "").trim();

    resultsByCategory[category] = createReceipt(
      `Traveler signal: ${placeLabel || thread.title}`,
      `community:${category}`,
      latest ? `Latest update: "${latest}"` : "Recent traveler update available.",
      `/community?threadId=${threadId}`,
    );
  }

  return resultsByCategory;
}

module.exports = {
  createReceipt,
  fetchCommunityEvidence,
};
