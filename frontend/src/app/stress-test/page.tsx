"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { RouteMap } from "@/components/route-map";

const SearchBox = dynamic(
  () => import("@mapbox/search-js-react").then((module) => module.SearchBox),
  {
    ssr: false,
  },
);

type Severity = "high" | "medium" | "low";
type Confidence = "high" | "medium" | "low";
type DestinationSuggestion = {
  id: string;
  name: string;
  region: string;
  country: string;
  latitude: number;
  longitude: number;
  label: string;
};

type RoutePreview = {
  profile: string;
  origin: DestinationSuggestion;
  destination: DestinationSuggestion;
  primaryRoute: {
    distanceKm: number;
    durationMinutes: number;
    geometry?: {
      coordinates?: number[][];
    };
    legs: Array<{
      distanceKm: number;
      durationMinutes: number;
      summary: string;
    }>;
  };
  alternateRoutes: Array<{
    distanceKm: number;
    durationMinutes: number;
    geometry?: {
      coordinates?: number[][];
    };
    legs: Array<{
      distanceKm: number;
      durationMinutes: number;
      summary: string;
    }>;
  }>;
};

type AnalysisResult = {
  tripTitle: string;
  origin?: string;
  region: string;
  destination: string;
  travelDate: string;
  status: "needs-pivot" | "monitor";
  confidence: Confidence;
  summary: string;
  originalItinerary: string;
  itemAnalysis: Array<{
    id: string;
    timeLabel: string;
    line: string;
    status: "safe" | "monitor" | "risky";
    hourlyWeather?: {
      time: string;
      temperature: number;
      conditionLabel: string;
      chanceOfRain: number;
      chanceOfSnow: number;
      windSpeed: number;
      precipitationMm: number;
    } | null;
    reasons: string[];
    recommendedAction: string;
    actions: string[];
  }>;
  priorities: string[];
  conflicts: Array<{
    id: string;
    severity: Severity;
    label: string;
    summary: string;
    impact: string;
    receipt: {
      title: string;
      sourceType: string;
      detail: string;
      url: string;
    };
  }>;
  pivot: {
    title: string;
    summary: string;
    confidence: Confidence;
    actions: string[];
    affiliatePrompt: string;
  };
  receipts: Array<{
    title: string;
    sourceType: string;
    detail: string;
    url: string;
  }>;
  route?: RoutePreview | null;
  weather: {
    destination?: string;
    region: string;
    date: string;
    requestedDate?: string;
    exactDateMatch?: boolean;
    dateNotice?: string | null;
    availableDates?: string[];
    locationLabel: string;
    resolvedQuery?: string;
    provider?: string;
    planMode?: string;
    forecastWindowDays?: number;
    latitude?: number;
    longitude?: number;
    conditionLabel: string;
    temperatureMax: number | null;
    temperatureMin: number | null;
    precipitationSum: number | null;
    precipitationProbabilityMax: number | null;
    chanceOfSnow?: number | null;
    windSpeedMax: number | null;
    sourceUrl: string;
    risk: {
      level: "high" | "medium" | "low" | "unknown";
      summary: string;
    };
  };
  limitations: string[];
  generatedAt: string;
};

const sampleItinerary = `8:00 AM - Depart from Raikot Bridge
10:00 AM - Jeep transfer toward Tattu village
1:30 PM - Hike segment to Fairy Meadows viewpoint
5:00 PM - Check in at guest house
8:30 PM - Return to nearby market for dinner`;

const priorityOptions = [
  { id: "safety", label: "Safety first" },
  { id: "weather", label: "Weather sensitivity" },
  { id: "budget", label: "Budget awareness" },
  { id: "comfort", label: "Comfort preference" },
];

const severityStyles: Record<Severity, string> = {
  high: "border-rose-300/60 bg-rose-50 text-rose-950",
  medium: "border-amber-300/60 bg-amber-50 text-amber-950",
  low: "border-sky-300/60 bg-sky-50 text-sky-950",
};

const confidenceTone: Record<Confidence, string> = {
  high: "text-emerald-700 bg-emerald-100",
  medium: "text-amber-800 bg-amber-100",
  low: "text-rose-700 bg-rose-100",
};

const timelineTone: Record<"safe" | "monitor" | "risky", string> = {
  safe: "border-emerald-200 bg-emerald-50 text-emerald-950",
  monitor: "border-amber-200 bg-amber-50 text-amber-950",
  risky: "border-rose-200 bg-rose-50 text-rose-950",
};

const apiBaseUrl =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000";
const mapboxToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;

function buildSuggestionFromRetrieve(feature: any): DestinationSuggestion | null {
  if (!feature) {
    return null;
  }

  const center = Array.isArray(feature.geometry?.coordinates)
    ? (feature.geometry.coordinates as number[])
    : Array.isArray(feature.coordinates)
      ? (feature.coordinates as number[])
      : [];
  const properties =
    typeof feature.properties === "object" && feature.properties
      ? (feature.properties as Record<string, unknown>)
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
    String(properties.name || feature.name || feature.text || "").trim() ||
    String(feature.place_name || "").split(",")[0] ||
    "Selected place";
  const region = String(regionEntry?.name || districtEntry?.name || "").trim();
  const country = String(countryEntry?.name || "Pakistan").trim();
  const fullLabel = String(
    properties.full_address ||
      properties.place_formatted ||
      feature.place_name ||
      feature.name ||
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
    id: String(feature.id || `${name}-${latitude}-${longitude}`),
    name,
    region,
    country,
    latitude,
    longitude,
    label: fullLabel || [name, region, country].filter(Boolean).join(", "),
  };
}

function getRetrieveCandidates(response: any): any[] {
  if (Array.isArray(response?.features)) {
    return response.features;
  }

  if (Array.isArray(response?.suggestions)) {
    return response.suggestions;
  }

  return [];
}

function getSearchBoxOptions() {
  return {
    country: "pk",
    language: "en,ur",
    proximity: [73.0479, 33.6844] as [number, number],
  };
}

export default function StressTestPage() {
  const [tripTitle, setTripTitle] = useState("Fairy Meadows test route");
  const [origin, setOrigin] = useState("");
  const [selectedOrigin, setSelectedOrigin] =
    useState<DestinationSuggestion | null>(null);
  const [originLookupError, setOriginLookupError] = useState<string | null>(null);
  const [destination, setDestination] = useState("Fairy Meadows");
  const [selectedDestination, setSelectedDestination] =
    useState<DestinationSuggestion | null>(null);
  const [locationLookupError, setLocationLookupError] = useState<string | null>(
    null,
  );
  const [travelDate, setTravelDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [transportMode, setTransportMode] = useState("Mixed itinerary");
  const [itinerary, setItinerary] = useState(sampleItinerary);
  const [priorities, setPriorities] = useState<string[]>([
    "safety",
    "weather",
  ]);
  const [routePreview, setRoutePreview] = useState<RoutePreview | null>(null);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [mapSelectionMode, setMapSelectionMode] = useState<
    "origin" | "destination" | null
  >(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedOrigin || !selectedDestination) {
      setRoutePreview(null);
      setRouteError(null);
      setIsLoadingRoute(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingRoute(true);
    setRouteError(null);

    const timeoutId = window.setTimeout(async () => {
      try {
        const response = await fetch(`${apiBaseUrl}/route/preview`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          signal: controller.signal,
          body: JSON.stringify({
            origin: selectedOrigin,
            destination: selectedDestination,
            transportMode,
          }),
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to preview route.");
        }

        setRoutePreview(data);
      } catch (routePreviewError) {
        if (!controller.signal.aborted) {
          setRoutePreview(null);
          setRouteError(
            routePreviewError instanceof Error
              ? routePreviewError.message
              : "Unable to preview route.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingRoute(false);
        }
      }
    }, 200);

    return () => {
      controller.abort();
      window.clearTimeout(timeoutId);
    };
  }, [selectedOrigin, selectedDestination, transportMode]);

  const statusLabel = useMemo(() => {
    if (!result) {
      return "Ready for analysis";
    }

    return result.status === "needs-pivot" ? "Pivot recommended" : "Monitor";
  }, [result]);

  const travelWindowItems = useMemo(() => {
    return (result?.itemAnalysis || []).filter((item) =>
      /depart|drive|road|route|transfer|jeep|bus|car|bridge|pass|track|trail|hike|walk/i.test(
        item.line,
      ),
    );
  }, [result]);

  const searchBoxOptions = useMemo(() => getSearchBoxOptions(), []);

  const togglePriority = (priorityId: string) => {
    setPriorities((current) =>
      current.includes(priorityId)
        ? current.filter((item) => item !== priorityId)
        : [...current, priorityId],
    );
  };

  async function handleMapPick({
    latitude,
    longitude,
  }: {
    latitude: number;
    longitude: number;
  }) {
    if (!mapSelectionMode) {
      return;
    }

    try {
      const response = await fetch(`${apiBaseUrl}/locations/reverse`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          latitude,
          longitude,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to resolve the clicked map point.");
      }

      const pickedLocation = data.location as DestinationSuggestion;

      if (mapSelectionMode === "origin") {
        setOrigin(pickedLocation.name);
        setSelectedOrigin(pickedLocation);
        setOriginLookupError(null);
      } else {
        setDestination(pickedLocation.name);
        setSelectedDestination(pickedLocation);
        setLocationLookupError(null);
      }

      setMapSelectionMode(null);
    } catch (mapPickError) {
      const message =
        mapPickError instanceof Error
          ? mapPickError.message
          : "Unable to resolve the clicked map point.";

      if (mapSelectionMode === "origin") {
        setOriginLookupError(message);
      } else {
        setLocationLookupError(message);
      }
    }
  }

  function handleMapSearchPick(location: DestinationSuggestion) {
    if (mapSelectionMode === "origin") {
      setOrigin(location.name);
      setSelectedOrigin(location);
      setOriginLookupError(null);
      setMapSelectionMode(null);
      return;
    }

    setDestination(location.name);
    setSelectedDestination(location);
    setLocationLookupError(null);
    if (mapSelectionMode === "destination") {
      setMapSelectionMode(null);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      if (!selectedOrigin) {
        throw new Error(
          "Select an exact route origin from the dropdown before running the stress test.",
        );
      }

      if (!selectedDestination) {
        throw new Error(
          "Select an exact destination from the dropdown before running the stress test.",
        );
      }

      const response = await fetch(`${apiBaseUrl}/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tripTitle,
          origin,
          selectedOrigin,
          region: "All Pakistan",
          destination,
          selectedDestination,
          travelDate,
          transportMode,
          itinerary,
          priorities,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to analyze itinerary.");
      }

      setResult(data);
      if (data.route) {
        setRoutePreview(data.route);
      }
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Unable to analyze itinerary.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(103,232,249,0.18),_transparent_26%),radial-gradient(circle_at_top_right,_rgba(251,191,36,0.20),_transparent_20%),linear-gradient(180deg,_#f5fbff_0%,_#ecf5ff_48%,_#f7fbff_100%)] text-slate-900">
      <div className="mx-auto flex w-full max-w-7xl flex-col px-6 py-6 sm:px-8 lg:px-10">
        <header className="sticky top-4 z-30 rounded-full border border-white/70 bg-white/75 px-5 py-3 shadow-[0_20px_60px_rgba(15,23,42,0.10)] backdrop-blur-xl">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-sky-900">
                Ramble Command Center
              </p>
              <p className="text-xs text-slate-500">
                Stress-test itineraries before reality breaks them.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <a
                href="/command-center"
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              >
                Back to command center
              </a>
              <span className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
                {statusLabel}
              </span>
            </div>
          </div>
        </header>

        <section className="grid gap-6 py-10 xl:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-6">
            <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.22em] text-sky-800">
                    Itinerary intake
                  </p>
                  <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
                    Build the first real Ramble flow
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTripTitle("Fairy Meadows test route");
                    setOrigin("Raikot Bridge");
                    setSelectedOrigin({
                      id: "Raikot Bridge-35.3907-74.5783",
                      name: "Raikot Bridge",
                      region: "Gilgit-Baltistan",
                      country: "Pakistan",
                      latitude: 35.3907,
                      longitude: 74.5783,
                      label: "Raikot Bridge, Gilgit-Baltistan, Pakistan",
                    });
                    setOriginLookupError(null);
                    setDestination("Fairy Meadows");
                    setSelectedDestination(null);
                    setLocationLookupError(null);
                    setRoutePreview(null);
                    setRouteError(null);
                    setTravelDate(new Date().toISOString().slice(0, 10));
                    setTransportMode("Mixed itinerary");
                    setItinerary(sampleItinerary);
                    setPriorities(["safety", "weather"]);
                  }}
                  className="rounded-full border border-cyan-200 bg-cyan-50 px-4 py-2 text-sm font-medium text-cyan-900 transition hover:bg-cyan-100"
                >
                  Load sample
                </button>
              </div>

              <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-slate-700">
                      Where are you right now?
                    </span>
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition focus-within:border-sky-400 focus-within:ring-4 focus-within:ring-sky-100">
                      <SearchBox
                        accessToken={mapboxToken || ""}
                        value={origin}
                        onChange={(value) => {
                          setOrigin(value);
                          setSelectedOrigin(null);
                          setOriginLookupError(null);
                        }}
                        onRetrieve={(response) => {
                          const suggestion = getRetrieveCandidates(response)
                            .map(buildSuggestionFromRetrieve)
                            .find(Boolean);

                          if (!suggestion) {
                            setOriginLookupError(
                              "Unable to resolve the selected current location.",
                            );
                            return;
                          }

                          setOrigin(suggestion.name);
                          setSelectedOrigin(suggestion);
                          setOriginLookupError(null);
                        }}
                        options={{
                          ...searchBoxOptions,
                        }}
                        placeholder="Search current location with Mapbox"
                      />
                    </div>
                    <span className="mt-2 block text-xs text-slate-500">
                      Choose your exact current location so Ramble can mark it on the map, draw the valid route, and estimate live travel time.
                    </span>
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() =>
                          setMapSelectionMode((current) =>
                            current === "origin" ? null : "origin",
                          )
                        }
                        className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                          mapSelectionMode === "origin"
                            ? "bg-slate-900 text-white"
                            : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {mapSelectionMode === "origin"
                          ? "Click map to set current location"
                          : "Pick current location on map"}
                      </button>
                    </div>
                    <div className="mt-3 space-y-2">
                      {selectedOrigin ? (
                        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                          Current location locked: {selectedOrigin.label}
                        </div>
                      ) : null}
                      {!selectedOrigin && originLookupError ? (
                        <p className="text-xs text-rose-700">{originLookupError}</p>
                      ) : null}
                      {!selectedOrigin && origin.trim().length > 0 ? (
                        <p className="text-xs text-amber-700">
                          Exact origin not selected yet. Live routing starts after you choose a suggestion.
                        </p>
                      ) : null}
                    </div>
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-slate-700">
                      Trip title
                    </span>
                    <input
                      value={tripTitle}
                      onChange={(event) => setTripTitle(event.target.value)}
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                      placeholder="Weekend route stress test"
                    />
                  </label>

                </div>

                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-slate-700">
                    Where do you want to go?
                  </span>
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition focus-within:border-sky-400 focus-within:ring-4 focus-within:ring-sky-100">
                    <SearchBox
                      accessToken={mapboxToken || ""}
                      value={destination}
                      onChange={(value) => {
                        setDestination(value);
                        setSelectedDestination(null);
                        setLocationLookupError(null);
                      }}
                      onRetrieve={(response) => {
                        const suggestion = getRetrieveCandidates(response)
                          .map(buildSuggestionFromRetrieve)
                          .find(Boolean);

                        if (!suggestion) {
                          setLocationLookupError(
                            "Unable to resolve the selected destination.",
                          );
                          return;
                        }

                        setDestination(suggestion.name);
                        setSelectedDestination(suggestion);
                        setLocationLookupError(null);
                      }}
                      options={{
                        ...searchBoxOptions,
                      }}
                      placeholder="Search destination with Mapbox"
                    />
                  </div>
                  <span className="mt-2 block text-xs text-slate-500">
                    Choose the exact destination so Ramble can build the actual route, compare timing windows, and ground weather to the right place.
                  </span>
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setMapSelectionMode((current) =>
                          current === "destination" ? null : "destination",
                        )
                      }
                      className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                        mapSelectionMode === "destination"
                          ? "bg-slate-900 text-white"
                          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {mapSelectionMode === "destination"
                        ? "Click map to set destination"
                        : "Pick destination on map"}
                    </button>
                  </div>
                  <div className="mt-3 space-y-2">
                    {selectedDestination ? (
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                        Destination locked: {selectedDestination.label}
                      </div>
                    ) : null}
                    {!selectedDestination && locationLookupError ? (
                      <p className="text-xs text-rose-700">{locationLookupError}</p>
                    ) : null}
                    {!selectedDestination && destination.trim().length > 0 ? (
                      <p className="text-xs text-amber-700">
                        Exact place not selected yet. Weather will only run after you choose a suggestion.
                      </p>
                    ) : null}
                  </div>
                </label>

                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-slate-700">
                      Travel date
                    </span>
                    <input
                      type="text"
                      value={travelDate}
                      onChange={(event) => setTravelDate(event.target.value)}
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                      placeholder="YYYY-MM-DD"
                    />
                    <span className="mt-2 block text-xs text-slate-500">
                      Type the date as `YYYY-MM-DD`, for example `2026-04-05`.
                    </span>
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-slate-700">
                      Primary transport mode
                    </span>
                    <select
                      value={transportMode}
                      onChange={(event) => setTransportMode(event.target.value)}
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                    >
                      <option>Mixed itinerary</option>
                      <option>Private car</option>
                      <option>Jeep transfer</option>
                      <option>Public transport</option>
                      <option>Walking / hiking</option>
                    </select>
                  </label>
                </div>

                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-slate-700">
                    Paste itinerary
                  </span>
                  <textarea
                    value={itinerary}
                    onChange={(event) => setItinerary(event.target.value)}
                    rows={9}
                    className="w-full rounded-[1.5rem] border border-slate-200 bg-[linear-gradient(180deg,_rgba(255,255,255,1),_rgba(248,250,252,0.94))] px-4 py-4 text-sm leading-7 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                    placeholder="8:00 AM - Depart from hotel..."
                  />
                </label>

                <div>
                  <p className="mb-3 text-sm font-medium text-slate-700">
                    Analysis priorities
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {priorityOptions.map((option) => {
                      const active = priorities.includes(option.id);

                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => togglePriority(option.id)}
                          className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                            active
                              ? "bg-slate-900 text-white shadow-[0_10px_30px_rgba(15,23,42,0.18)]"
                              : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-[1.5rem] bg-[linear-gradient(135deg,_rgba(14,165,233,0.12),_rgba(251,191,36,0.14))] p-4">
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        This MVP is intentionally transparent
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        It flags uncertainty, shows receipts, and avoids pretending
                        weak data is strong evidence.
                      </p>
                    </div>
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="inline-flex items-center justify-center rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {isLoading ? "Running stress test..." : "Run Stress Test"}
                    </button>
                  </div>
                </div>
              </form>

              {error ? (
                <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
                  {error}
                </div>
              ) : null}
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-[1.75rem] border border-white/80 bg-white/80 p-5">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-cyan-800">
                  Input
                </p>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  Paste a rough itinerary instead of building a full trip from scratch.
                </p>
              </div>
              <div className="rounded-[1.75rem] border border-white/80 bg-white/80 p-5">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-amber-700">
                  Processing
                </p>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  The backend checks route fragility, timing, and exposure to disruption.
                </p>
              </div>
              <div className="rounded-[1.75rem] border border-white/80 bg-white/80 p-5">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-700">
                  Output
                </p>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  Users receive conflicts, receipts, confidence, and a pivot recommendation.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-[2rem] border border-slate-200/70 bg-[linear-gradient(180deg,_rgba(15,23,42,0.96),_rgba(30,41,59,0.96))] p-6 text-white shadow-[0_30px_80px_rgba(15,23,42,0.22)]">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.22em] text-cyan-200">
                    Stress-test output
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold">
                    {result?.tripTitle || "Awaiting itinerary analysis"}
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-slate-200">
                    {(result?.weather?.locationLabel || result?.destination || destination) +
                      ` · ${result?.travelDate || travelDate}`}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                      result
                        ? confidenceTone[result.confidence]
                        : "bg-white/10 text-white"
                    }`}
                  >
                    {result ? `${result.confidence} confidence` : "No result yet"}
                  </span>
                </div>
              </div>

              <div className="mt-5 rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4">
                <p className="text-sm font-medium text-slate-300">Analysis summary</p>
                <p className="mt-2 text-base leading-7 text-white/90">
                  {result?.summary ||
                    "Run the stress test to see conflict detection, trust receipts, and a pivot recommendation."}
                </p>
              </div>

              <div className="mt-5 rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-300">Live route map</p>
                    <p className="mt-2 text-base text-white/90">
                      {routePreview
                        ? `${routePreview.origin.label} to ${routePreview.destination.label}`
                        : "Select an exact origin and destination to preview the route."}
                    </p>
                  </div>
                  <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-slate-200">
                    {routePreview?.profile || "routing pending"}
                  </span>
                </div>
                <div className="mt-4">
                  <RouteMap
                    token={mapboxToken}
                    routePreview={routePreview}
                    selectedOrigin={selectedOrigin}
                    selectedDestination={selectedDestination}
                    clickMode={mapSelectionMode}
                    onMapPick={handleMapPick}
                    onMapSearchPick={handleMapSearchPick}
                  />
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-white/10 px-4 py-3">
                    <p className="text-xs uppercase tracking-[0.18em] text-slate-400">
                      Route time
                    </p>
                    <p className="mt-2 text-lg font-semibold text-white">
                      {routePreview?.primaryRoute
                        ? `${routePreview.primaryRoute.durationMinutes} min`
                        : "--"}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/10 px-4 py-3">
                    <p className="text-xs uppercase tracking-[0.18em] text-slate-400">
                      Distance
                    </p>
                    <p className="mt-2 text-lg font-semibold text-white">
                      {routePreview?.primaryRoute
                        ? `${routePreview.primaryRoute.distanceKm} km`
                        : "--"}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/10 px-4 py-3">
                    <p className="text-xs uppercase tracking-[0.18em] text-slate-400">
                      Alternate routes
                    </p>
                    <p className="mt-2 text-lg font-semibold text-white">
                      {routePreview ? routePreview.alternateRoutes.length : "--"}
                    </p>
                  </div>
                </div>
                <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-200">
                  {routePreview
                    ? `Ramble is currently drawing the actual valid ${routePreview.profile} path that Mapbox can resolve between your current location and destination.`
                    : "Once both places are selected, Ramble will draw the actual valid path it can resolve on the live map."}
                </div>
                {isLoadingRoute ? (
                  <p className="mt-4 text-sm text-cyan-100">
                    Checking live routing and travel time...
                  </p>
                ) : null}
                {routeError ? (
                  <div className="mt-4 rounded-2xl border border-rose-300/30 bg-rose-100/10 px-4 py-3 text-sm text-rose-100">
                    {routeError}
                  </div>
                ) : null}
                {routePreview?.alternateRoutes?.length ? (
                  <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-200">
                    Fastest alternate adds{" "}
                    {Math.max(
                      routePreview.alternateRoutes[0].durationMinutes -
                        routePreview.primaryRoute.durationMinutes,
                      0,
                    )}{" "}
                    minutes compared with the primary route.
                  </div>
                ) : null}
                {travelWindowItems.length ? (
                  <div className="mt-4 rounded-[1.35rem] border border-white/10 bg-white/[0.04] p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-slate-300">
                        Travel windows on this route
                      </p>
                      <span className="text-xs text-slate-500">
                        itinerary-time weather check
                      </span>
                    </div>
                    <div className="mt-4 space-y-3">
                      {travelWindowItems.slice(0, 4).map((item) => (
                        <div
                          key={item.id}
                          className="rounded-2xl border border-white/10 bg-slate-950/30 px-4 py-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
                                {item.timeLabel}
                              </p>
                              <p className="mt-1 text-sm font-medium text-white">
                                {item.line}
                              </p>
                            </div>
                            <span
                              className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${timelineTone[item.status]}`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <p className="mt-3 text-sm text-slate-300">
                            {item.hourlyWeather
                              ? `${item.hourlyWeather.conditionLabel} around ${item.hourlyWeather.temperature}°C, rain ${item.hourlyWeather.chanceOfRain}% and wind ${item.hourlyWeather.windSpeed} km/h near this movement window.`
                              : "Hourly travel weather has not been grounded for this segment yet."}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="mt-5 rounded-[1.5rem] border border-cyan-400/15 bg-cyan-400/10 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-cyan-100">
                      Live weather grounding
                    </p>
                    <p className="mt-2 text-xl font-semibold text-white">
                      {result?.weather
                        ? `${result.weather.conditionLabel} for ${result.weather.locationLabel}`
                        : "Awaiting forecast"}
                    </p>
                  </div>
                  {result?.weather ? (
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                        result.weather.risk.level === "high"
                          ? "bg-rose-100 text-rose-700"
                          : result.weather.risk.level === "medium"
                            ? "bg-amber-100 text-amber-800"
                            : result.weather.risk.level === "low"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {result.weather.risk.level} weather risk
                    </span>
                  ) : null}
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-white/10 px-4 py-3">
                    <p className="text-xs uppercase tracking-[0.18em] text-cyan-100/70">
                      Temperature
                    </p>
                    <p className="mt-2 text-lg font-semibold text-white">
                      {result?.weather
                        ? `Low ${result.weather.temperatureMin ?? "-"}°C / High ${result.weather.temperatureMax ?? "-"}°C`
                        : "--"}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/10 px-4 py-3">
                    <p className="text-xs uppercase tracking-[0.18em] text-cyan-100/70">
                      Rain probability
                    </p>
                    <p className="mt-2 text-lg font-semibold text-white">
                      {result?.weather?.precipitationProbabilityMax ?? "--"}%
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/10 px-4 py-3">
                    <p className="text-xs uppercase tracking-[0.18em] text-cyan-100/70">
                      Wind speed
                    </p>
                    <p className="mt-2 text-lg font-semibold text-white">
                      {result?.weather?.windSpeedMax ?? "--"} km/h
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-6 text-cyan-50">
                  {result?.weather?.risk.summary ||
                    "The live weather panel will populate after the first analysis run."}
                </p>
                {result?.weather ? (
                  <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-cyan-100/80">
                    <span className="rounded-full bg-white/10 px-3 py-1">
                      Source: {result.weather.provider || "Weather provider"}
                    </span>
                    {result.weather.latitude !== undefined &&
                    result.weather.longitude !== undefined ? (
                      <span className="rounded-full bg-white/10 px-3 py-1">
                        {result.weather.latitude}, {result.weather.longitude}
                      </span>
                    ) : null}
                    <a
                      href={result.weather.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full bg-white/10 px-3 py-1 transition hover:bg-white/20"
                    >
                      View provider docs
                    </a>
                  </div>
                ) : null}
                {result?.weather?.dateNotice ? (
                  <div className="mt-4 rounded-2xl border border-amber-300/30 bg-amber-100/10 px-4 py-3 text-sm text-amber-50">
                    {result.weather.dateNotice}
                  </div>
                ) : null}
                {result?.weather?.planMode === "free-tier-safe" ? (
                  <div className="mt-4 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm text-cyan-50">
                    Forecast access is intentionally limited to the immediate{" "}
                    {result.weather.forecastWindowDays || 3}-day window so the
                    MVP remains stable on the free plan.
                  </div>
                ) : null}
                {result?.weather?.availableDates?.length ? (
                  <div className="mt-4 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm text-cyan-50">
                    Available forecast dates: {result.weather.availableDates.join(", ")}
                  </div>
                ) : null}
              </div>

              <div className="mt-5 rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-300">
                    Segment-by-segment timeline
                  </p>
                  <span className="text-xs text-slate-500">
                    Ramble decision order
                  </span>
                </div>
                <div className="mt-4 space-y-3">
                  {(result?.itemAnalysis || []).length ? (
                    result?.itemAnalysis.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-[1.35rem] border border-white/10 bg-white/[0.03] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs uppercase tracking-[0.22em] text-slate-500">
                              {item.timeLabel}
                            </p>
                            <p className="mt-2 text-base font-medium text-white">
                              {item.line}
                            </p>
                          </div>
                          <span
                            className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${timelineTone[item.status]}`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <div className="mt-3 space-y-2 text-sm text-slate-300">
                          {item.reasons.map((reason) => (
                            <p key={reason}>{reason}</p>
                          ))}
                        </div>
                        <div className="mt-4 rounded-2xl border border-cyan-400/20 bg-cyan-400/10 px-3 py-2 text-sm text-cyan-100">
                          Next move: {item.recommendedAction}
                        </div>
                        {item.hourlyWeather ? (
                          <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-slate-300">
                            Forecast near this time: {item.hourlyWeather.conditionLabel},{" "}
                            {item.hourlyWeather.temperature}°C, rain {item.hourlyWeather.chanceOfRain}%,
                            wind {item.hourlyWeather.windSpeed} km/h
                          </div>
                        ) : null}
                      </div>
                    ))
                  ) : (
                    <div className="rounded-[1.35rem] border border-dashed border-white/15 bg-white/[0.03] p-4 text-sm text-slate-400">
                      The timeline will appear after the first analysis run.
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-5 grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
                <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-300">
                      Original itinerary
                    </p>
                    <span className="text-xs text-slate-500">
                      {result ? "Locked for reference" : "Waiting for input"}
                    </span>
                  </div>
                  <pre className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-200">
                    {result?.originalItinerary || itinerary}
                  </pre>
                </div>

                <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-300">
                      Recommended pivot
                    </p>
                    <span className="rounded-full bg-amber-400/15 px-3 py-1 text-xs font-medium text-amber-200">
                      {result?.status === "needs-pivot" ? "Action advised" : "Monitor"}
                    </span>
                  </div>
                  <h3 className="mt-3 text-xl font-semibold text-white">
                    {result?.pivot.title || "No pivot generated yet"}
                  </h3>
                  <p className="mt-3 text-sm leading-6 text-slate-300">
                    {result?.pivot.summary ||
                      "This area will show Ramble's best next move once the itinerary is analyzed."}
                  </p>
                  <div className="mt-4 space-y-2">
                    {(result?.pivot.actions || []).map((action) => (
                      <div
                        key={action}
                        className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-100"
                      >
                        {action}
                      </div>
                    ))}
                  </div>
                  {result?.pivot.affiliatePrompt ? (
                    <button
                      type="button"
                      className="mt-4 rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-slate-100"
                    >
                      {result.pivot.affiliatePrompt}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-[1.08fr_0.92fr]">
              <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)]">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-slate-950">
                    Conflict feed
                  </h3>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                    {result?.conflicts.length || 0} items
                  </span>
                </div>
                <div className="mt-4 space-y-3">
                  {(result?.conflicts || []).length ? (
                    result?.conflicts.map((conflict) => (
                      <article
                        key={conflict.id}
                        className="rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div
                              className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold capitalize ${severityStyles[conflict.severity]}`}
                            >
                              {conflict.severity}
                            </div>
                            <h4 className="mt-3 text-base font-semibold text-slate-950">
                              {conflict.label}
                            </h4>
                          </div>
                        </div>
                        <p className="mt-3 text-sm leading-6 text-slate-600">
                          {conflict.summary}
                        </p>
                        <p className="mt-2 text-sm leading-6 text-slate-500">
                          {conflict.impact}
                        </p>
                      </article>
                    ))
                  ) : (
                    <div className="rounded-[1.5rem] border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500">
                      No conflicts yet. Submit the itinerary to populate the feed.
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-6">
                <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)]">
                  <h3 className="text-lg font-semibold text-slate-950">Receipts</h3>
                  <div className="mt-4 space-y-3">
                    {(result?.receipts || []).length ? (
                      result?.receipts.map((receipt) => (
                        <a
                          key={`${receipt.title}-${receipt.url}`}
                          href={receipt.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block rounded-[1.5rem] border border-slate-200 bg-[linear-gradient(180deg,_#ffffff,_#f8fbff)] p-4 transition hover:-translate-y-0.5 hover:border-slate-300"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <p className="font-semibold text-slate-950">
                              {receipt.title}
                            </p>
                            <span className="rounded-full bg-cyan-50 px-3 py-1 text-xs font-medium capitalize text-cyan-900">
                              {receipt.sourceType}
                            </span>
                          </div>
                          <p className="mt-2 text-sm leading-6 text-slate-600">
                            {receipt.detail}
                          </p>
                        </a>
                      ))
                    ) : (
                      <div className="rounded-[1.5rem] border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500">
                        Receipt links will appear here after analysis.
                      </div>
                    )}
                  </div>
                </div>

                <div className="rounded-[2rem] border border-white/80 bg-[linear-gradient(135deg,_rgba(251,191,36,0.22),_rgba(255,255,255,0.88))] p-6 shadow-[0_24px_70px_rgba(15,23,42,0.06)]">
                  <h3 className="text-lg font-semibold text-slate-950">
                    Limitations and confidence
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    Ramble should always reveal when evidence is directional, incomplete,
                    or inferred.
                  </p>
                  <div className="mt-4 space-y-2">
                    {(result?.limitations || []).length ? (
                      result?.limitations.map((limitation) => (
                        <div
                          key={limitation}
                          className="rounded-2xl bg-white/75 px-4 py-3 text-sm leading-6 text-slate-700"
                        >
                          {limitation}
                        </div>
                      ))
                    ) : (
                      <div className="rounded-2xl bg-white/75 px-4 py-3 text-sm leading-6 text-slate-700">
                        The limitation panel will populate after the first run.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
