import { NextRequest, NextResponse } from "next/server";
import { getCached, setCached } from "@/lib/cache";
import { haversineKm, parseNearbyIntent } from "@/lib/intent";

const OVERPASS_MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
];

export type NearbyPlace = {
  id: string;
  name: string;
  category: string;
  lat: number;
  lon: number;
  distanceKm: number;
  address: string | null;
  openingHours: string | null;
  phone: string | null;
  website: string | null;
};

type OverpassElement = {
  id: number;
  type: "node" | "way" | "relation";
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

function sanitizeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildOverpassQuery(lat: number, lon: number, radiusM: number, rawQuery: string) {
  const { filter, cleanKeyword } = parseNearbyIntent(rawQuery);
  const around = `around:${radiusM},${lat},${lon}`;

  if (filter) {
    const clause = filter.value.includes("|")
      ? `["${filter.key}"~"^(${filter.value})$"]`
      : `["${filter.key}"="${filter.value}"]`;
    return {
      query: `[out:json][timeout:12];(nwr${clause}(${around}););out center tags 40;`,
      intentLabel: filter.label,
    };
  }

  const escaped = sanitizeRegex(cleanKeyword || rawQuery.trim());
  return {
    query: `[out:json][timeout:12];(nwr["name"~"${escaped}",i](${around});nwr["amenity"~"${escaped}",i](${around});nwr["shop"~"${escaped}",i](${around}););out center tags 40;`,
    intentLabel: `Matching "${cleanKeyword || rawQuery.trim()}"`,
  };
}

function formatCategory(tags: Record<string, string>): string {
  const raw = tags.amenity || tags.shop || tags.healthcare || tags.leisure || tags.tourism || "place";
  return raw.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatAddress(tags: Record<string, string>): string | null {
  const parts = [
    tags["addr:housenumber"],
    tags["addr:street"],
    tags["addr:suburb"] || tags["addr:neighbourhood"],
    tags["addr:city"],
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : null;
}

export async function GET(request: NextRequest) {
  const rawLat = request.nextUrl.searchParams.get("lat");
  const rawLon = request.nextUrl.searchParams.get("lon");
  const latParam = rawLat !== null && rawLat.trim() !== "" ? Number(rawLat) : NaN;
  const lonParam = rawLon !== null && rawLon.trim() !== "" ? Number(rawLon) : NaN;
  const radiusParam = Math.min(Math.max(Number(request.nextUrl.searchParams.get("radius")) || 3000, 500), 10000);
  const q = request.nextUrl.searchParams.get("q")?.trim() || "pharmacies near me";

  if (!Number.isFinite(latParam) || !Number.isFinite(lonParam)) {
    return NextResponse.json({ error: "Valid latitude (lat) and longitude (lon) are required." }, { status: 400 });
  }

  const cacheKey = `nearby:${latParam.toFixed(3)}:${lonParam.toFixed(3)}:${radiusParam}:${q.toLowerCase()}`;
  const cached = getCached<{
    places: NearbyPlace[];
    intentLabel: string;
    source: string;
    count: number;
  }>(cacheKey);

  if (cached) {
    return NextResponse.json({ ...cached, cached: true, warnings: [] });
  }

  const { query, intentLabel } = buildOverpassQuery(latParam, lonParam, radiusParam, q);
  const warnings: string[] = [];

  for (const mirror of OVERPASS_MIRRORS) {
    try {
      const res = await fetch(mirror, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "NESCA-Round1-Prototype/1.0 (https://github.com/abhijeetmiskin)",
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(12000),
      });

      if (!res.ok) {
        warnings.push(`${new URL(mirror).hostname} returned HTTP ${res.status}`);
        continue;
      }

      const data = (await res.json()) as { elements?: OverpassElement[] };
      const seen = new Set<string>();
      const places: NearbyPlace[] = [];

      for (const el of data.elements || []) {
        const pLat = el.lat ?? el.center?.lat;
        const pLon = el.lon ?? el.center?.lon;
        const tags = el.tags || {};
        if (pLat === undefined || pLon === undefined) continue;

        const name = tags.name || tags["name:en"] || `${formatCategory(tags)} (Unnamed)`;
        const dedupeKey = `${name.toLowerCase()}|${pLat.toFixed(4)}|${pLon.toFixed(4)}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);

        places.push({
          id: `${el.type}-${el.id}`,
          name,
          category: formatCategory(tags),
          lat: pLat,
          lon: pLon,
          distanceKm: Number(haversineKm(latParam, lonParam, pLat, pLon).toFixed(2)),
          address: formatAddress(tags),
          openingHours: tags.opening_hours || null,
          phone: tags.phone || tags["contact:phone"] || null,
          website: tags.website || tags["contact:website"] || null,
        });
      }

      places.sort((a, b) => a.distanceKm - b.distanceKm);
      const payload = {
        places: places.slice(0, 30),
        intentLabel,
        source: `OpenStreetMap Overpass (${new URL(mirror).hostname})`,
        count: Math.min(places.length, 30),
      };

      setCached(cacheKey, payload, 5 * 60 * 1000);
      return NextResponse.json({ ...payload, cached: false, warnings });
    } catch (err) {
      warnings.push(
        `${new URL(mirror).hostname} failed: ${err instanceof Error ? err.message : "timeout"}`
      );
    }
  }

  return NextResponse.json(
    {
      error: "All public Overpass API mirrors are currently busy or timed out. Please retry in a few seconds.",
      warnings,
      intentLabel,
    },
    { status: 503 }
  );
}
