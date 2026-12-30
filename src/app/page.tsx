"use client";

import { useState } from "react";
import { Compass, Radio } from "lucide-react";
import NearbyMarketplace from "@/components/NearbyMarketplace";
import TopicFeed from "@/components/TopicFeed";

export default function Home() {
  const [tab, setTab] = useState<"marketplace" | "feed">("marketplace");

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                NESCA Round 1
              </span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                100% Live Real Data
              </span>
            </div>
            <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
              Founding Engineer Screening Prototypes
            </h1>
          </div>

          <nav className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTab("marketplace")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                tab === "marketplace"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Compass className="h-4 w-4 text-emerald-600" />
              1. Nearby Marketplace
            </button>
            <button
              type="button"
              onClick={() => setTab("feed")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                tab === "feed"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Radio className="h-4 w-4 text-indigo-600" />
              2. Topic Social Feed
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {tab === "marketplace" ? <NearbyMarketplace /> : <TopicFeed />}
      </main>

      <footer className="mx-auto max-w-6xl px-4 pb-8 pt-4 text-center text-xs text-slate-400">
        Built by Abhijeet Miskin · Live sources: OpenStreetMap (Nominatim &amp; Overpass), Mastodon, Hacker News, Dev.to &amp; Lemmy · Zero mock listings.
      </footer>
    </div>
  );
}
