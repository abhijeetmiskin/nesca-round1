"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import {
  MapPin,
  Search,
  LocateFixed,
  Loader2,
  ExternalLink,
  Clock,
  Phone,
  Globe,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import type { NearbyPlace } from "@/app/api/nearby/route";

const MarketplaceMap = dynamic(() => import("./MarketplaceMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] w-full items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-sm text-slate-500 lg:h-[560px]">
      Loading interactive map...
    </div>
  ),
});

const PRESET_LOCATIONS = [
  { label: "Indiranagar, Bengaluru", lat: 12.9784, lon: 77.6408 },
  { label: "Baner, Pune", lat: 18.559, lon: 73.7868 },
  { label: "Hitech City, Hyderabad", lat: 17.4435, lon: 78.3772 },
  { label: "Vidyanagar, Hubballi", lat: 15.3647, lon: 75.124 },
];

const QUICK_QUERIES = [
  "pharmacies near me",
  "cafes near me",
  "hospitals near me",
  "ATMs near me",
  "gyms near me",
  "restaurants near me",
  "groceries near me",
];

type NearbyResponse = {
  places: NearbyPlace[];
  intentLabel: string;
  source: string;
  count: number;
  cached: boolean;
  warnings: string[];
  error?: string;
};

export default function NearbyMarketplace() {
  const [locationLabel, setLocationLabel] = useState(PRESET_LOCATIONS[0].label);
  const [center, setCenter] = useState<[number, number]>([
    PRESET_LOCATIONS[0].lat,
    PRESET_LOCATIONS[0].lon,
  ]);
  const [manualLoc, setManualLoc] = useState("");
  const [locResults, setLocResults] = useState<Array<{ label: string; lat: number; lon: number }>>([]);
  const [locLoading, setLocLoading] = useState(false);

  const [query, setQuery] = useState("pharmacies near me");
  const [radius, setRadius] = useState(3000);
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [intentLabel, setIntentLabel] = useState("Pharmacies");
  const [source, setSource] = useState("");
  const [cached, setCached] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const fetchNearby = useCallback(
    async (lat: number, lon: number, searchText: string, rad: number) => {
      if (!searchText.trim()) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/nearby?lat=${lat}&lon=${lon}&radius=${rad}&q=${encodeURIComponent(searchText)}`
        );
        const data = (await res.json()) as NearbyResponse;
        if (!res.ok) {
          setError(data.error || "Failed to fetch live nearby results.");
          setWarnings(data.warnings || []);
          setPlaces([]);
          return;
        }
        setPlaces(data.places || []);
        setIntentLabel(data.intentLabel);
        setSource(data.source);
        setCached(data.cached);
        setWarnings(data.warnings || []);
        setSelectedId(data.places?.[0]?.id ?? null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Network error.");
        setPlaces([]);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchNearby(center[0], center[1], query, radius);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center[0], center[1], radius]);

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      setError("Browser geolocation is not supported here. Enter a city or area manually.");
      return;
    }
    setLocLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        setCenter([lat, lon]);
        try {
          const res = await fetch(`/api/geocode?lat=${lat}&lon=${lon}`);
          const data = await res.json();
          setLocationLabel(data.label || `${lat.toFixed(4)}, ${lon.toFixed(4)}`);
        } catch {
          setLocationLabel(`${lat.toFixed(4)}, ${lon.toFixed(4)}`);
        } finally {
          setLocLoading(false);
        }
      },
      (geoErr) => {
        setLocLoading(false);
        setError(`Location access denied (${geoErr.message}). Use manual location search instead.`);
      },
      { timeout: 10000 }
    );
  };

  const handleLocationSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualLoc.trim()) return;
    setLocLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(manualLoc.trim())}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not find that location.");
        return;
      }
      setLocResults(data.results || []);
      if (data.results?.length === 1) {
        const first = data.results[0];
        setCenter([first.lat, first.lon]);
        setLocationLabel(first.label);
        setLocResults([]);
        setManualLoc("");
      } else if (!data.results?.length) {
        setError("No matching location found. Try a broader city or area name.");
      }
    } catch {
      setError("Geocoding network error. Please try again.");
    } finally {
      setLocLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchNearby(center[0], center[1], query, radius);
  };

  return (
    <div className="space-y-5">
      {/* Controls card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Location Controls */}
          <div className="space-y-2 lg:col-span-5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Location
            </label>
            <div className="flex gap-2">
              <form onSubmit={handleLocationSearch} className="relative flex-1">
                <MapPin className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  value={manualLoc}
                  onChange={(e) => setManualLoc(e.target.value)}
                  placeholder="Search city or area (e.g. Koramangala)..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white"
                />
              </form>
              <button
                type="button"
                onClick={handleGeolocate}
                disabled={locLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                title="Detect my current location"
              >
                {locLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4 text-blue-600" />}
                <span className="hidden sm:inline">Detect</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
              <span className="font-medium text-slate-800">Active:</span>
              <span className="truncate max-w-[260px]">{locationLabel}</span>
            </div>
            {locResults.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-1.5 shadow-md">
                {locResults.map((item) => (
                  <button
                    key={`${item.lat}-${item.lon}`}
                    type="button"
                    onClick={() => {
                      setCenter([item.lat, item.lon]);
                      setLocationLabel(item.label);
                      setLocResults([]);
                      setManualLoc("");
                    }}
                    className="block w-full rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-emerald-50 hover:text-emerald-900"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              {PRESET_LOCATIONS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setCenter([preset.lat, preset.lon]);
                    setLocationLabel(preset.label);
                    setLocResults([]);
                  }}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                >
                  {preset.label.split(",")[0]}
                </button>
              ))}
            </div>
          </div>

          {/* Search Controls */}
          <div className="space-y-2 lg:col-span-7">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Plain-Language Search
            </label>
            <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder='Try "pharmacies near me", "coffee", "hospitals", "EV charging"...'
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>
              <select
                value={radius}
                onChange={(e) => setRadius(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 outline-none focus:border-emerald-500"
              >
                <option value={1000}>1 km</option>
                <option value={3000}>3 km</option>
                <option value={5000}>5 km</option>
                <option value={10000}>10 km</option>
              </select>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                Search
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {QUICK_QUERIES.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setQuery(q);
                    fetchNearby(center[0], center[1], q, radius);
                  }}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                    query.toLowerCase() === q.toLowerCase()
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:bg-emerald-50"
                  }`}
                >
                  {q.replace(" near me", "")}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Status Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
              Intent: {intentLabel}
            </span>
            <span>
              Showing <strong className="text-slate-800">{places.length}</strong> live results within{" "}
              {radius / 1000} km
            </span>
            {cached && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                Cached (5m TTL)
              </span>
            )}
          </div>
          {source && <span className="text-[11px] text-slate-400">Source: {source}</span>}
        </div>
      </div>

      {/* Error / Warnings */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">{error}</p>
            {warnings.length > 0 && (
              <p className="mt-1 text-xs text-rose-700">Mirror diagnostics: {warnings.join(" | ")}</p>
            )}
          </div>
        </div>
      )}

      {/* Map + List Split View */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <MarketplaceMap
            center={center}
            places={places}
            selectedId={selectedId}
            onSelect={(id) => setSelectedId(id)}
          />
        </div>

        <div className="max-h-[560px] space-y-2.5 overflow-y-auto pr-1 lg:col-span-5">
          {loading ? (
            <div className="flex h-48 items-center justify-center rounded-2xl border border-slate-200 bg-white text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-600" />
              Querying live OpenStreetMap Overpass data...
            </div>
          ) : places.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No live places found for this query & radius. Try expanding the radius to 5–10 km or choosing another category chip.
            </div>
          ) : (
            places.map((place, idx) => {
              const isSelected = place.id === selectedId;
              const mapsUrl = `https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lon}#map=18/${place.lat}/${place.lon}`;
              return (
                <div
                  key={place.id}
                  onClick={() => setSelectedId(place.id)}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    isSelected
                      ? "border-slate-900 bg-slate-50 shadow-sm"
                      : "border-slate-200 bg-white hover:border-emerald-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
                          isSelected ? "bg-slate-900" : "bg-emerald-600"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">{place.name}</h3>
                        <p className="text-xs text-slate-500">{place.category}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                      {place.distanceKm} km
                    </span>
                  </div>

                  <div className="mt-2.5 space-y-1 pl-8 text-xs text-slate-600">
                    {place.address && <p>{place.address}</p>}
                    {place.openingHours && (
                      <p className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        <span>{place.openingHours}</span>
                      </p>
                    )}
                    {place.phone && (
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        <span>{place.phone}</span>
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                      >
                        View on Map <ExternalLink className="h-3 w-3" />
                      </a>
                      {place.website && (
                        <a
                          href={place.website.startsWith("http") ? place.website : `https://${place.website}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                        >
                          <Globe className="h-3 w-3" /> Website
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
