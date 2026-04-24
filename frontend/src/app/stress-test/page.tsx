"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type {
  AnalysisResult,
  DestinationSuggestion,
  PivotDecision,
  RoutePreview,
} from "./types";
import { StressTestOutput } from "./stress-test-output";
import {
  sampleItinerary,
  priorityOptions,
  apiBaseUrl,
  mapboxToken,
} from "./constants";
import {
  buildSuggestionFromRetrieve,
  getRetrieveCandidates,
  getSearchBoxOptions,
} from "./mapbox-helpers";
import { AppShell } from "@/components/app-shell";

const SearchBox = dynamic(
  () => import("@mapbox/search-js-react").then((module) => module.SearchBox),
  {
    ssr: false,
  },
);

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
  const [itineraryMode, setItineraryMode] = useState<"paste" | "generate">("generate");
  const [tripDays, setTripDays] = useState(3);
  const [roughDayPlan, setRoughDayPlan] = useState("");
  const [isGeneratingItinerary, setIsGeneratingItinerary] = useState(false);
  const [generationNote, setGenerationNote] = useState<string | null>(null);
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
  const [isConfirmingPivot, setIsConfirmingPivot] = useState(false);
  const [pivotConfirmation, setPivotConfirmation] = useState<{
    pivotType: PivotDecision;
    confirmedAt: string;
  } | null>(null);
  const [feedbackRating, setFeedbackRating] = useState<number | null>(null);
  const [feedbackComment, setFeedbackComment] = useState<string>("");
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [pivotError, setPivotError] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  useEffect(() => {
    // Reset confirmation/feedback whenever a new analysis run is loaded.
    setPivotConfirmation(null);
    setFeedbackRating(null);
    setFeedbackComment("");
    setIsSubmittingFeedback(false);
    setPivotError(null);
    setFeedbackError(null);
    setFeedbackSubmitted(false);
  }, [result?.tripId]);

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

  async function handleGenerateItinerary() {
    setIsGeneratingItinerary(true);
    setGenerationNote(null);
    setError(null);
    try {
      if (!selectedDestination) {
        throw new Error(
          "Select an exact destination from the search before generating an itinerary.",
        );
      }
      if (!selectedOrigin) {
        throw new Error(
          "Select an exact current location from the search before generating an itinerary.",
        );
      }

      const response = await fetch(`${apiBaseUrl}/itinerary/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin,
          selectedOrigin,
          destination,
          region: "All Pakistan",
          selectedDestination,
          tripDays,
          roughDayPlan,
          travelStartDate: travelDate,
          travelDate,
          transportMode,
          priorities,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to generate itinerary.");
      }
      setItinerary(String(data.itinerary || ""));
      setGenerationNote(
        [data.generationNotes, data.source === "openai" ? "Source: OpenAI" : "Source: built-in template"]
          .filter(Boolean)
          .join(" · "),
      );
    } catch (genError) {
      setError(
        genError instanceof Error ? genError.message : "Unable to generate itinerary.",
      );
    } finally {
      setIsGeneratingItinerary(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      if (!itinerary.trim()) {
        throw new Error("Paste an itinerary or generate a draft before running the stress test.");
      }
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

  async function confirmPivot(decision: PivotDecision) {
    if (!result?.tripId) return;
    setPivotError(null);
    setIsConfirmingPivot(true);
    try {
      const response = await fetch(`${apiBaseUrl}/trips/${result.tripId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pivotType: decision,
          selectedAction: decision,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Unable to confirm pivot.");
      }

      setPivotConfirmation({
        pivotType: decision,
        confirmedAt: new Date().toISOString(),
      });
    } catch (confirmError) {
      setPivotError(
        confirmError instanceof Error ? confirmError.message : "Unable to confirm pivot.",
      );
    } finally {
      setIsConfirmingPivot(false);
    }
  }

  async function submitFeedback() {
    if (!result?.tripId) return;
    if (!feedbackRating) {
      setFeedbackError("Please select a rating before submitting.");
      return;
    }

    setFeedbackError(null);
    setIsSubmittingFeedback(true);
    try {
      const response = await fetch(`${apiBaseUrl}/trips/${result.tripId}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating: feedbackRating,
          comment: feedbackComment.trim() || null,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Unable to submit feedback.");
      }

      // Keep the UI lightweight: treat successful submit as end state.
      setIsSubmittingFeedback(false);
      setFeedbackSubmitted(true);
    } catch (feedbackSubmitError) {
      setFeedbackError(
        feedbackSubmitError instanceof Error
          ? feedbackSubmitError.message
          : "Unable to submit feedback.",
      );
      setIsSubmittingFeedback(false);
    }
  }

  return (
    <AppShell
      eyebrow="Live route validation"
      title="Stress test"
      subtitle="Stress-test itineraries before reality breaks them."
      secondaryAction={{ label: "Back to command center", href: "/command-center" }}
      primaryAction={{ label: "Open community", href: "/community" }}
    >
      <div className="mb-4 flex flex-wrap items-center justify-end gap-3">
        <span className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
          {statusLabel}
        </span>
      </div>

      <section className="grid gap-6 pb-10 pt-2 xl:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-6">
            <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur-xl dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.70),rgba(2,6,23,0.54))]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.22em] text-sky-800 dark:text-cyan-100">
                    Itinerary intake
                  </p>
                  <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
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
                    setItineraryMode("paste");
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
                      <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">
                      Where are you right now?
                    </span>
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition focus-within:border-sky-400 focus-within:ring-4 focus-within:ring-sky-100 dark:border-white/10 dark:bg-slate-950/40">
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
                    <span className="mt-2 block text-xs text-slate-500 dark:text-slate-300">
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
                            : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-100 dark:hover:bg-white/[0.10]"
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
                    <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">
                      Trip title
                    </span>
                    <input
                      value={tripTitle}
                      onChange={(event) => setTripTitle(event.target.value)}
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100 dark:border-white/10 dark:bg-slate-950/40 dark:text-slate-100 dark:placeholder:text-slate-400"
                      placeholder="Weekend route stress test"
                    />
                  </label>

                </div>

                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">
                    Where do you want to go?
                  </span>
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition focus-within:border-sky-400 focus-within:ring-4 focus-within:ring-sky-100 dark:border-white/10 dark:bg-slate-950/40">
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
                  <span className="mt-2 block text-xs text-slate-500 dark:text-slate-300">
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
                          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-100 dark:hover:bg-white/[0.10]"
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
                      <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">
                      Travel date
                    </span>
                    <input
                      type="text"
                      value={travelDate}
                      onChange={(event) => setTravelDate(event.target.value)}
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100 dark:border-white/10 dark:bg-slate-950/40 dark:text-slate-100 dark:placeholder:text-slate-400"
                      placeholder="YYYY-MM-DD"
                    />
                    <span className="mt-2 block text-xs text-slate-500 dark:text-slate-300">
                      Type the date as `YYYY-MM-DD`, for example `2026-04-05`.
                    </span>
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">
                      Primary transport mode
                    </span>
                    <select
                      value={transportMode}
                      onChange={(event) => setTransportMode(event.target.value)}
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100 dark:border-white/10 dark:bg-slate-950/40 dark:text-slate-100"
                    >
                      <option>Mixed itinerary</option>
                      <option>Private car</option>
                      <option>Jeep transfer</option>
                      <option>Public transport</option>
                      <option>Walking / hiking</option>
                    </select>
                  </label>
                </div>

                <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-slate-950/40">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                    Itinerary source
                  </p>
                  <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-400">
                    Generate a time-stamped draft using destination, trip length, travel date, transport
                    mode, priorities, and live forecast windows (OpenWeatherMap). Edit the text
                    before running analysis. Opening hours in drafts are typical ranges—verify locally.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setItineraryMode("generate")}
                      className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                        itineraryMode === "generate"
                          ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950"
                          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-200"
                      }`}
                    >
                      AI / template draft
                    </button>
                    <button
                      type="button"
                      onClick={() => setItineraryMode("paste")}
                      className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                        itineraryMode === "paste"
                          ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950"
                          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-200"
                      }`}
                    >
                      Paste only
                    </button>
                  </div>
                  {itineraryMode === "generate" ? (
                    <div className="mt-4 space-y-3">
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                          Optional rough day plan (engine will elaborate)
                        </span>
                        <textarea
                          value={roughDayPlan}
                          onChange={(event) => setRoughDayPlan(event.target.value)}
                          rows={4}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs leading-6 dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-100"
                          placeholder={"Day 1 Islamabad to Naran\nDay 2 Naran to Babusar\nDay 3 Naran to Sharan Forest\nDay 4 Sharan to Siri Paye and then to Islamabad"}
                        />
                        <span className="mt-1 block text-[11px] text-slate-500 dark:text-slate-400">
                          Give brief day routes. Ramble expands them into a timed, realistic draft.
                        </span>
                      </label>
                      <div className="flex flex-wrap items-end gap-3">
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                          Trip length (days)
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={14}
                          value={tripDays}
                          onChange={(event) =>
                            setTripDays(
                              Math.min(14, Math.max(1, Number(event.target.value) || 1)),
                            )
                          }
                          className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-100"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={isGeneratingItinerary}
                        onClick={() => void handleGenerateItinerary()}
                        className="rounded-full bg-sky-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-cyan-600 dark:hover:bg-cyan-500"
                      >
                        {isGeneratingItinerary ? "Generating…" : "Generate draft itinerary"}
                      </button>
                      </div>
                    </div>
                  ) : null}
                </div>

                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">
                    {itineraryMode === "generate" ? "Itinerary (generated or edit by hand)" : "Paste itinerary"}
                  </span>
                  <textarea
                    value={itinerary}
                    onChange={(event) => setItinerary(event.target.value)}
                    rows={9}
                    className="w-full rounded-[1.5rem] border border-slate-200 bg-[linear-gradient(180deg,_rgba(255,255,255,1),_rgba(248,250,252,0.94))] px-4 py-4 text-sm leading-7 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100 dark:border-white/10 dark:bg-slate-950/40 dark:text-slate-100 dark:placeholder:text-slate-400"
                    placeholder="8:00 AM - Depart from hotel… (or click Generate draft itinerary)"
                  />
                </label>
                {generationNote ? (
                  <p className="text-xs leading-5 text-slate-600 dark:text-slate-400">{generationNote}</p>
                ) : null}

                <div>
                  <p className="mb-3 text-sm font-medium text-slate-700 dark:text-slate-200">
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
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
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
              <div className="rounded-[1.75rem] border border-white/80 bg-white/80 p-5 dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.66),rgba(2,6,23,0.44))]">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-cyan-800">
                  Input
                </p>
                <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  Generate a draft from destination + days + weather, or paste your own lines.
                </p>
              </div>
              <div className="rounded-[1.75rem] border border-white/80 bg-white/80 p-5 dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.66),rgba(2,6,23,0.44))]">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-amber-700">
                  Processing
                </p>
                <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  The backend checks route fragility, timing, and exposure to disruption.
                </p>
              </div>
              <div className="rounded-[1.75rem] border border-white/80 bg-white/80 p-5 dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.66),rgba(2,6,23,0.44))]">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-700">
                  Output
                </p>
                <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  Users receive conflicts, receipts, confidence, and a pivot recommendation.
                </p>
              </div>
            </div>
          </div>

          <StressTestOutput
            result={result}
            itinerary={itinerary}
            destination={destination}
            travelDate={travelDate}
            routePreview={routePreview}
            isLoadingRoute={isLoadingRoute}
            routeError={routeError}
            travelWindowItems={travelWindowItems}
            selectedOrigin={selectedOrigin}
            selectedDestination={selectedDestination}
            mapSelectionMode={mapSelectionMode}
            mapboxToken={mapboxToken}
            handleMapPick={handleMapPick}
            handleMapSearchPick={handleMapSearchPick}
            confirmPivot={confirmPivot}
            isConfirmingPivot={isConfirmingPivot}
            pivotConfirmation={pivotConfirmation}
            pivotError={pivotError}
            feedbackRating={feedbackRating}
            setFeedbackRating={setFeedbackRating}
            feedbackComment={feedbackComment}
            setFeedbackComment={setFeedbackComment}
            submitFeedback={submitFeedback}
            isSubmittingFeedback={isSubmittingFeedback}
            feedbackError={feedbackError}
            feedbackSubmitted={feedbackSubmitted}
          />
      </section>
    </AppShell>
  );
}
