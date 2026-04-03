"use client";

import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import MapboxGeocoder from "@mapbox/mapbox-gl-geocoder";

type SelectedPlace = {
  id?: string;
  name?: string;
  region?: string;
  country?: string;
  latitude: number;
  longitude: number;
  label: string;
};

type RoutePreview = {
  profile: string;
  origin: SelectedPlace;
  destination: SelectedPlace;
  primaryRoute: {
    distanceKm: number;
    durationMinutes: number;
    geometry?: {
      coordinates?: number[][];
    };
  };
};

type RouteMapProps = {
  token?: string;
  routePreview: RoutePreview | null;
  selectedOrigin?: SelectedPlace | null;
  selectedDestination?: SelectedPlace | null;
  clickMode?: "origin" | "destination" | null;
  onMapPick?: (coordinates: { latitude: number; longitude: number }) => void;
  onMapSearchPick?: (location: SelectedPlace) => void;
};

const DEFAULT_CENTER: [number, number] = [73.0479, 33.6844];

function clearRouteArtifacts(map: mapboxgl.Map) {
  if (map.getLayer("ramble-route")) {
    map.removeLayer("ramble-route");
  }
  if (map.getSource("ramble-route")) {
    map.removeSource("ramble-route");
  }
}

function updateRouteOnMap(map: mapboxgl.Map, routePreview: RoutePreview | null) {
  clearRouteArtifacts(map);

  if (!routePreview?.primaryRoute?.geometry?.coordinates?.length) {
    map.easeTo({ center: DEFAULT_CENTER, zoom: 5.2, duration: 800 });
    return;
  }

  map.addSource("ramble-route", {
    type: "geojson",
    data: {
      type: "Feature",
      geometry: {
        type: "LineString",
        coordinates: routePreview.primaryRoute.geometry.coordinates,
      },
      properties: {},
    },
  });

  map.addLayer({
    id: "ramble-route",
    type: "line",
    source: "ramble-route",
    paint: {
      "line-color": "#38bdf8",
      "line-width": 5,
      "line-opacity": 0.92,
    },
  });
}

export function RouteMap({
  token,
  routePreview,
  selectedOrigin,
  selectedDestination,
  clickMode,
  onMapPick,
  onMapSearchPick,
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const originMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const destinationMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const geocoderRef = useRef<any>(null);

  useEffect(() => {
    if (!containerRef.current || !token || mapRef.current) {
      return;
    }

    mapboxgl.accessToken = token;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: "mapbox://styles/mapbox/dark-v11",
      center: DEFAULT_CENTER,
      zoom: 5.2,
      attributionControl: false,
    });

    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");

    const geocoder = new MapboxGeocoder({
      accessToken: token,
      mapboxgl,
      marker: false,
      countries: "pk",
      language: "en,ur",
      placeholder: "Search on map for current location or destination",
      proximity: {
        longitude: DEFAULT_CENTER[0],
        latitude: DEFAULT_CENTER[1],
      },
    });

    geocoder.on("result", (event: { result: any }) => {
      const feature = event.result;
      const center = Array.isArray(feature.center) ? feature.center : null;

      if (!center || typeof center[0] !== "number" || typeof center[1] !== "number") {
        return;
      }

      onMapSearchPick?.({
        id: String(feature.id || `${feature.text}-${center[1]}-${center[0]}`),
        name: feature.text || feature.place_name?.split(",")[0] || "Selected place",
        region:
          feature.context?.find((entry: { id?: string; text?: string }) =>
            String(entry.id || "").startsWith("region."),
          )?.text ||
          feature.context?.find((entry: { id?: string; text?: string }) =>
            String(entry.id || "").startsWith("district."),
          )?.text ||
          "",
        country:
          feature.context?.find((entry: { id?: string; text?: string }) =>
            String(entry.id || "").startsWith("country."),
          )?.text || "Pakistan",
        latitude: center[1],
        longitude: center[0],
        label: feature.place_name || feature.text || "Selected place",
      });
    });

    map.addControl(geocoder, "top-left");
    geocoderRef.current = geocoder;
    mapRef.current = map;

    return () => {
      geocoderRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [token, onMapSearchPick]);

  useEffect(() => {
    const map = mapRef.current;

    if (!map) {
      return;
    }

    const renderRoute = () => {
      if (!map.isStyleLoaded()) {
        return;
      }
      updateRouteOnMap(map, routePreview);
    };

    if (map.isStyleLoaded()) {
      renderRoute();
    } else {
      map.once("load", renderRoute);
      map.once("styledata", renderRoute);
    }

    if (!routePreview?.primaryRoute?.geometry?.coordinates?.length) {
      return () => {
        map.off("load", renderRoute);
        map.off("styledata", renderRoute);
      };
    }

    const originMarker = document.createElement("div");
    originMarker.className = "route-marker route-marker-origin";
    const destinationMarker = document.createElement("div");
    destinationMarker.className = "route-marker route-marker-destination";

    originMarkerRef.current?.remove();
    destinationMarkerRef.current?.remove();

    originMarkerRef.current = new mapboxgl.Marker(originMarker)
      .setLngLat([routePreview.origin.longitude, routePreview.origin.latitude])
      .addTo(map);

    destinationMarkerRef.current = new mapboxgl.Marker(destinationMarker)
      .setLngLat([routePreview.destination.longitude, routePreview.destination.latitude])
      .addTo(map);

    const bounds = routePreview.primaryRoute.geometry.coordinates.reduce(
      (memo, coordinate) => memo.extend([coordinate[0], coordinate[1]]),
      new mapboxgl.LngLatBounds(
        [routePreview.origin.longitude, routePreview.origin.latitude],
        [routePreview.destination.longitude, routePreview.destination.latitude],
      ),
    );

    map.fitBounds(bounds, {
      padding: 56,
      duration: 900,
    });

    return () => {
      map.off("load", renderRoute);
      map.off("styledata", renderRoute);
    };
  }, [routePreview]);

  useEffect(() => {
    const map = mapRef.current;

    if (!map || routePreview) {
      return;
    }

    originMarkerRef.current?.remove();
    destinationMarkerRef.current?.remove();
    originMarkerRef.current = null;
    destinationMarkerRef.current = null;

    if (selectedOrigin) {
      const originMarker = document.createElement("div");
      originMarker.className = "route-marker route-marker-origin";
      originMarkerRef.current = new mapboxgl.Marker(originMarker)
        .setLngLat([selectedOrigin.longitude, selectedOrigin.latitude])
        .addTo(map);
    }

    if (selectedDestination) {
      const destinationMarker = document.createElement("div");
      destinationMarker.className = "route-marker route-marker-destination";
      destinationMarkerRef.current = new mapboxgl.Marker(destinationMarker)
        .setLngLat([selectedDestination.longitude, selectedDestination.latitude])
        .addTo(map);
    }
  }, [selectedOrigin, selectedDestination, routePreview]);

  useEffect(() => {
    const map = mapRef.current;

    if (!map) {
      return;
    }

    const handleLoad = () => {
      if (!routePreview) {
        map.easeTo({ center: DEFAULT_CENTER, zoom: 5.2, duration: 800 });
      }
    };

    map.on("load", handleLoad);
    return () => {
      map.off("load", handleLoad);
    };
  }, [routePreview]);

  useEffect(() => {
    const map = mapRef.current;

    if (!map || !onMapPick) {
      return;
    }

    const handleClick = (event: mapboxgl.MapMouseEvent) => {
      onMapPick({
        latitude: event.lngLat.lat,
        longitude: event.lngLat.lng,
      });
    };

    map.on("click", handleClick);
    return () => {
      map.off("click", handleClick);
    };
  }, [onMapPick]);

  return (
    <div className="relative overflow-hidden rounded-[1.6rem] border border-white/10 bg-slate-950/60">
      <div ref={containerRef} className="h-[300px] w-full" />
      {!token ? (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/78 px-6 text-center text-sm text-slate-200">
          Add `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` in the frontend environment to render the live route map.
        </div>
      ) : null}
      {token && !routePreview ? (
        <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200 backdrop-blur">
          Select both origin and destination to preview a live route.
        </div>
      ) : null}
      {token && clickMode ? (
        <div className="absolute inset-x-4 top-4 rounded-2xl border border-cyan-400/20 bg-slate-950/85 px-4 py-3 text-sm text-cyan-100 backdrop-blur">
          Click anywhere on the map to set your{" "}
          {clickMode === "origin" ? "current location" : "destination"}.
        </div>
      ) : null}
    </div>
  );
}
