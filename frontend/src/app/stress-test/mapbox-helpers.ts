import type { DestinationSuggestion } from "./types";

export function buildSuggestionFromRetrieve(feature: unknown): DestinationSuggestion | null {
  if (!feature || typeof feature !== "object") {
    return null;
  }

  const f = feature as Record<string, unknown>;

  const center = Array.isArray((f.geometry as { coordinates?: unknown })?.coordinates)
    ? ((f.geometry as { coordinates: number[] }).coordinates as number[])
    : Array.isArray(f.coordinates)
      ? (f.coordinates as number[])
      : [];
  const properties =
    typeof f.properties === "object" && f.properties
      ? (f.properties as Record<string, unknown>)
      : {};

  const longitude = Number(center[0]);
  const latitude = Number(center[1]);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  const context = Array.isArray(properties.context)
    ? (properties.context as Array<Record<string, unknown>>)
    : [];
  const regionEntry =
    context.find((entry) => String(entry.mapbox_id || "").startsWith("region.")) ||
    context.find((entry) => String(entry.id || "").startsWith("region."));
  const districtEntry =
    context.find((entry) => String(entry.mapbox_id || "").startsWith("district.")) ||
    context.find((entry) => String(entry.id || "").startsWith("district."));
  const countryEntry =
    context.find((entry) => String(entry.mapbox_id || "").startsWith("country.")) ||
    context.find((entry) => String(entry.id || "").startsWith("country."));

  const name =
    String(properties.name || f.name || f.text || "").trim() ||
    String(f.place_name || "").split(",")[0] ||
    "Selected place";
  const region = String(regionEntry?.name || districtEntry?.name || "").trim();
  const country = String(countryEntry?.name || "Pakistan").trim();
  const fullLabel = String(
    properties.full_address ||
      properties.place_formatted ||
      f.place_name ||
      f.name ||
      "",
  ).trim();

  if (
    country &&
    country.toLowerCase() !== "pakistan" &&
    !fullLabel.toLowerCase().includes("pakistan")
  ) {
    return null;
  }

  return {
    id: String(f.id || `${name}-${latitude}-${longitude}`),
    name,
    region,
    country,
    latitude,
    longitude,
    label: fullLabel || [name, region, country].filter(Boolean).join(", "),
  };
}

export function getRetrieveCandidates(response: unknown): unknown[] {
  if (response && typeof response === "object") {
    const r = response as { features?: unknown; suggestions?: unknown };
    if (Array.isArray(r.features)) {
      return r.features;
    }
    if (Array.isArray(r.suggestions)) {
      return r.suggestions;
    }
  }
  return [];
}

export function getSearchBoxOptions() {
  return {
    country: "pk",
    language: "en,ur",
    proximity: [73.0479, 33.6844] as [number, number],
  };
}
