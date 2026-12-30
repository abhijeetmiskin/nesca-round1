import { NextRequest, NextResponse } from "next/server";
import { getCached, setCached } from "@/lib/cache";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim();
  const lat = request.nextUrl.searchParams.get("lat");
  const lon = request.nextUrl.searchParams.get("lon");

  const headers = {
    "User-Agent": "NESCA-Round1-Prototype/1.0 (https://github.com/abhijeetmiskin)",
    Accept: "application/json",
  };

  try {
    if (lat && lon) {
      const key = `rev:${Number(lat).toFixed(3)},${Number(lon).toFixed(3)}`;
      const cached = getCached<{ label: string }>(key);
      if (cached) return NextResponse.json({ ...cached, cached: true });

      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
      if (!res.ok) {
        return NextResponse.json(
          { error: `Reverse geocoding failed (HTTP ${res.status})` },
          { status: 502 }
        );
      }
      const data = await res.json();
      const addr = data.address || {};
      const parts = [
        addr.suburb || addr.neighbourhood || addr.quarter,
        addr.city || addr.town || addr.village || addr.county,
        addr.state,
      ].filter(Boolean);
      const result = {
        label: parts.join(", ") || data.display_name || `${lat}, ${lon}`,
      };
      setCached(key, result, 10 * 60 * 1000);
      return NextResponse.json({ ...result, cached: false });
    }

    if (!q || q.length < 2) {
      return NextResponse.json({ error: "Enter at least 2 characters for location search." }, { status: 400 });
    }

    const key = `geo:${q.toLowerCase()}`;
    const cached = getCached<{ results: Array<{ label: string; lat: number; lon: number }> }>(key);
    if (cached) return NextResponse.json({ ...cached, cached: true });

    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
    if (!res.ok) {
      return NextResponse.json(
        { error: `Location lookup failed (HTTP ${res.status}). Free Nominatim rate limit may be active.` },
        { status: 502 }
      );
    }

    const data = (await res.json()) as Array<{ display_name: string; lat: string; lon: string }>;
    const results = data.map((item) => ({
      label: item.display_name,
      lat: Number(item.lat),
      lon: Number(item.lon),
    }));
    setCached(key, { results }, 10 * 60 * 1000);
    return NextResponse.json({ results, cached: false });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Network error during geocoding.";
    return NextResponse.json({ error: message }, { status: 504 });
  }
}
