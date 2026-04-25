export type Severity = "high" | "medium" | "low";
export type Confidence = "high" | "medium" | "low";
export type PivotDecision = "proceed" | "wait" | "reroute";

export type DestinationSuggestion = {
  id: string;
  name: string;
  region: string;
  country: string;
  latitude: number;
  longitude: number;
  label: string;
};

export type RoutePreview = {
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

export type StayOption = {
  id: string;
  name: string;
  label: string;
  latitude: number | null;
  longitude: number | null;
  providerLinks: {
    googleMaps: string;
    booking: string;
    agoda: string;
    bookme: string;
  };
};

export type AnalysisResult = {
  tripTitle: string;
  tripId?: string;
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
    pivotType?: "proceed" | "wait" | "reroute";
    primaryAction?: string[];
    actions: string[];
    recommendedAlternatives?: {
      alternateRoute: RoutePreview["primaryRoute"] | null;
      stayOptions: StayOption[];
    };
    affiliatePrompt?: string;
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
