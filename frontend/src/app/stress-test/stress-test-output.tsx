"use client";

import { RouteMap } from "@/components/route-map";
import type { AnalysisResult, DestinationSuggestion, PivotDecision, RoutePreview } from "./types";
import { confidenceTone, severityStyles, timelineTone } from "./constants";

export type StressTestOutputProps = {
  result: AnalysisResult | null;
  itinerary: string;
  destination: string;
  travelDate: string;
  routePreview: RoutePreview | null;
  isLoadingRoute: boolean;
  routeError: string | null;
  travelWindowItems: AnalysisResult["itemAnalysis"];
  selectedOrigin: DestinationSuggestion | null;
  selectedDestination: DestinationSuggestion | null;
  mapSelectionMode: "origin" | "destination" | null;
  mapboxToken: string | undefined;
  handleMapPick: (p: { latitude: number; longitude: number }) => void;
  handleMapSearchPick: (location: DestinationSuggestion) => void;
  confirmPivot: (decision: PivotDecision) => void;
  isConfirmingPivot: boolean;
  pivotConfirmation: { pivotType: PivotDecision; confirmedAt: string } | null;
  pivotError: string | null;
  feedbackRating: number | null;
  setFeedbackRating: (n: number) => void;
  feedbackComment: string;
  setFeedbackComment: (v: string) => void;
  submitFeedback: () => void;
  isSubmittingFeedback: boolean;
  feedbackError: string | null;
  feedbackSubmitted: boolean;
};

export function StressTestOutput(props: StressTestOutputProps) {
  const {
    result,
    itinerary,
    destination,
    travelDate,
    routePreview,
    isLoadingRoute,
    routeError,
    travelWindowItems,
    selectedOrigin,
    selectedDestination,
    mapSelectionMode,
    mapboxToken,
    handleMapPick,
    handleMapSearchPick,
    confirmPivot,
    isConfirmingPivot,
    pivotConfirmation,
    pivotError,
    feedbackRating,
    setFeedbackRating,
    feedbackComment,
    setFeedbackComment,
    submitFeedback,
    isSubmittingFeedback,
    feedbackError,
    feedbackSubmitted,
  } = props;

  return (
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
              onMapSearchPick={(loc) =>
                handleMapSearchPick({
                  id: String(loc.id ?? `pick-${loc.latitude}-${loc.longitude}`),
                  name: String(loc.name ?? ""),
                  region: String(loc.region ?? ""),
                  country: String(loc.country ?? "Pakistan"),
                  latitude: loc.latitude,
                  longitude: loc.longitude,
                  label: loc.label,
                })
              }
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
            {result?.pivot?.pivotType ? (
              <span className="mt-2 inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white">
                pivot: {result.pivot.pivotType}
              </span>
            ) : null}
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
            {result?.pivot?.recommendedAlternatives?.alternateRoute ? (
              <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-3">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-300">
                  Alternate route
                </p>
                <p className="mt-2 text-sm text-slate-100">
                  Estimated duration:{" "}
                  {result.pivot.recommendedAlternatives.alternateRoute.durationMinutes} min
                  {result.route?.primaryRoute ? (
                    (() => {
                      const delta =
                        result.pivot.recommendedAlternatives!.alternateRoute!.durationMinutes -
                        result.route!.primaryRoute.durationMinutes;
                      return delta > 0 ? ` (+${delta} min)` : "";
                    })()
                  ) : null}
                </p>
              </div>
            ) : null}
            {result?.pivot?.recommendedAlternatives?.stayOptions?.length ? (
              <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-3">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-300">
                  Fallback stays
                </p>
                <div className="mt-3 space-y-2">
                  {result.pivot.recommendedAlternatives.stayOptions
                    .slice(0, 3)
                    .map((stay) => (
                      <div
                        key={stay.id}
                        className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold text-slate-100">
                              {stay.name}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {stay.label}
                            </p>
                          </div>
                          <a
                            href={stay.providerLinks.booking}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800"
                          >
                            Booking.com
                          </a>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            ) : null}
            {result?.tripId && result?.status === "needs-pivot" ? (
              <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-3">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-300">
                  Confirm pivot decision
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(["proceed", "wait", "reroute"] as PivotDecision[]).map(
                    (decision) => {
                      const label =
                        decision === "proceed"
                          ? "Proceed"
                          : decision === "wait"
                            ? "Wait"
                            : "Reroute";

                      return (
                        <button
                          key={decision}
                          type="button"
                          disabled={isConfirmingPivot}
                          onClick={() => confirmPivot(decision)}
                          className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                            pivotConfirmation?.pivotType === decision
                              ? "bg-emerald-500/15 text-emerald-100 border border-emerald-300/20"
                              : "border border-white/10 bg-white/[0.03] text-slate-200 hover:bg-white/[0.06]"
                          } disabled:cursor-not-allowed disabled:opacity-60`}
                        >
                          {label}
                        </button>
                      );
                    },
                  )}
                </div>
                {pivotError ? (
                  <p className="mt-2 text-xs text-rose-200">{pivotError}</p>
                ) : null}

                {pivotConfirmation ? (
                  <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                    <p className="text-xs uppercase tracking-[0.18em] text-slate-300">
                      Rate the suggestion
                    </p>
                    {!feedbackSubmitted ? (
                      <>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              disabled={isSubmittingFeedback}
                              onClick={() => setFeedbackRating(n)}
                              className={`rounded-full border px-3 py-2 text-xs font-semibold transition ${
                                feedbackRating === n
                                  ? "border-amber-200 bg-amber-400/15 text-amber-100"
                                  : "border-white/10 bg-white/[0.03] text-slate-200 hover:bg-white/[0.06]"
                              } disabled:cursor-not-allowed disabled:opacity-60`}
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                        <textarea
                          value={feedbackComment}
                          onChange={(e) => setFeedbackComment(e.target.value)}
                          rows={3}
                          placeholder="Optional note (e.g., timing was correct / wrong)"
                          className="mt-3 w-full resize-none rounded-2xl border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-slate-200 outline-none placeholder:text-slate-500"
                        />
                        {feedbackError ? (
                          <p className="mt-2 text-xs text-rose-200">{feedbackError}</p>
                        ) : null}
                        <button
                          type="button"
                          disabled={isSubmittingFeedback || !feedbackRating}
                          onClick={submitFeedback}
                          className="mt-3 rounded-full bg-amber-400/20 px-4 py-2 text-xs font-semibold text-amber-100 transition hover:bg-amber-400/25 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isSubmittingFeedback ? "Submitting..." : "Submit feedback"}
                        </button>
                      </>
                    ) : (
                      <p className="mt-3 text-xs text-emerald-100">
                        Thanks! Feedback submitted.
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
            ) : null}
            {result?.pivot?.affiliatePrompt ? (
              <button
                type="button"
                className="mt-4 rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-slate-100 dark:border dark:border-white/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
              >
                {result.pivot.affiliatePrompt}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.08fr_0.92fr]">
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.70),rgba(2,6,23,0.54))]">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-slate-950 dark:text-white">
              Conflict feed
            </h3>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 dark:bg-white/10 dark:text-slate-200">
              {result?.conflicts.length || 0} items
            </span>
          </div>
          <div className="mt-4 space-y-3">
            {(result?.conflicts || []).length ? (
              result?.conflicts.map((conflict) => (
                <article
                  key={conflict.id}
                  className="rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-slate-950/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div
                        className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold capitalize ${severityStyles[conflict.severity]}`}
                      >
                        {conflict.severity}
                      </div>
                      <h4 className="mt-3 text-base font-semibold text-slate-950 dark:text-white">
                        {conflict.label}
                      </h4>
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                    {conflict.summary}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                    {conflict.impact}
                  </p>
                </article>
              ))
            ) : (
              <div className="rounded-[1.5rem] border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500 dark:border-white/15 dark:bg-white/[0.03] dark:text-slate-400">
                No conflicts yet. Submit the itinerary to populate the feed.
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.70),rgba(2,6,23,0.54))]">
            <h3 className="text-lg font-semibold text-slate-950 dark:text-white">Receipts</h3>
            <div className="mt-4 space-y-3">
              {(result?.receipts || []).length ? (
                result?.receipts.map((receipt) => (
                  <a
                    key={`${receipt.title}-${receipt.url}`}
                    href={receipt.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-[1.5rem] border border-slate-200 bg-[linear-gradient(180deg,_#ffffff,_#f8fbff)] p-4 transition hover:-translate-y-0.5 hover:border-slate-300 dark:border-white/10 dark:bg-slate-950/50 dark:hover:border-white/20"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-semibold text-slate-950 dark:text-white">
                        {receipt.title}
                      </p>
                      <span className="rounded-full bg-cyan-50 px-3 py-1 text-xs font-medium capitalize text-cyan-900 dark:bg-cyan-200/10 dark:text-cyan-100">
                        {receipt.sourceType}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                      {receipt.detail}
                    </p>
                  </a>
                ))
              ) : (
                <div className="rounded-[1.5rem] border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500 dark:border-white/15 dark:bg-white/[0.03] dark:text-slate-400">
                  Receipt links will appear here after analysis.
                </div>
              )}
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/80 bg-[linear-gradient(135deg,_rgba(251,191,36,0.22),_rgba(255,255,255,0.88))] p-6 shadow-[0_24px_70px_rgba(15,23,42,0.06)] dark:border-white/10 dark:bg-[linear-gradient(135deg,_rgba(251,191,36,0.12),_rgba(15,23,42,0.72))]">
            <h3 className="text-lg font-semibold text-slate-950 dark:text-white">
              Limitations and confidence
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Ramble should always reveal when evidence is directional, incomplete,
              or inferred.
            </p>
            <div className="mt-4 space-y-2">
              {(result?.limitations || []).length ? (
                result?.limitations.map((limitation) => (
                  <div
                    key={limitation}
                    className="rounded-2xl bg-white/75 px-4 py-3 text-sm leading-6 text-slate-700 dark:bg-white/10 dark:text-slate-200"
                  >
                    {limitation}
                  </div>
                ))
              ) : (
                <div className="rounded-2xl bg-white/75 px-4 py-3 text-sm leading-6 text-slate-700 dark:bg-white/10 dark:text-slate-200">
                  The limitation panel will populate after the first run.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
