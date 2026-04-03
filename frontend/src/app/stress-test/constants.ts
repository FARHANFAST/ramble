import type { Confidence, Severity } from "./types";

export const sampleItinerary = `8:00 AM - Depart from Raikot Bridge
10:00 AM - Jeep transfer toward Tattu village
1:30 PM - Hike segment to Fairy Meadows viewpoint
5:00 PM - Check in at guest house
8:30 PM - Return to nearby market for dinner`;

export const priorityOptions = [
  { id: "safety", label: "Safety first" },
  { id: "weather", label: "Weather sensitivity" },
  { id: "budget", label: "Budget awareness" },
  { id: "comfort", label: "Comfort preference" },
];

export const severityStyles: Record<Severity, string> = {
  high: "border-rose-300/60 bg-rose-50 text-rose-950",
  medium: "border-amber-300/60 bg-amber-50 text-amber-950",
  low: "border-sky-300/60 bg-sky-50 text-sky-950",
};

export const confidenceTone: Record<Confidence, string> = {
  high: "text-emerald-700 bg-emerald-100",
  medium: "text-amber-800 bg-amber-100",
  low: "text-rose-700 bg-rose-100",
};

export const timelineTone: Record<"safe" | "monitor" | "risky", string> = {
  safe: "border-emerald-200 bg-emerald-50 text-emerald-950",
  monitor: "border-amber-200 bg-amber-50 text-amber-950",
  risky: "border-rose-200 bg-rose-50 text-rose-950",
};

export const apiBaseUrl =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000";

export const mapboxToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
