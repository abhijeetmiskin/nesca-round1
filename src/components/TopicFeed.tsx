"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Search,
  RefreshCw,
  Loader2,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import type { FeedItem, SocialPlatform, SourceStatus } from "@/app/api/feed/route";

const QUICK_TOPICS = [
  "latest AI updates",
  "robotics",
  "computer vision",
  "autonomous driving",
  "startups",
  "open source LLM",
];

const PLATFORM_STYLES: Record<SocialPlatform, { badge: string; dot: string }> = {
  Mastodon: { badge: "bg-indigo-50 text-indigo-700 border-indigo-200", dot: "bg-indigo-500" },
  "Hacker News": { badge: "bg-orange-50 text-orange-700 border-orange-200", dot: "bg-orange-500" },
  "Dev.to": { badge: "bg-violet-50 text-violet-700 border-violet-200", dot: "bg-violet-500" },
  Lemmy: { badge: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
};

function timeAgo(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function TopicFeed() {
  const [topic, setTopic] = useState("latest AI updates");
  const [items, setItems] = useState<FeedItem[]>([]);
  const [sources, setSources] = useState<SourceStatus[]>([]);
  const [activePlatform, setActivePlatform] = useState<SocialPlatform | "All">("All");
  const [loading, setLoading] = useState(false);
  const [cached, setCached] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFeed = useCallback(async (q: string) => {
    if (!q.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/feed?q=${encodeURIComponent(q.trim())}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to fetch live social feed.");
        return;
      }
      setItems(data.items || []);
      setSources(data.sources || []);
      setCached(Boolean(data.cached));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading feed.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFeed(topic);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActivePlatform("All");
    loadFeed(topic);
  };

  const filteredItems =
    activePlatform === "All" ? items : items.filter((item) => item.platform === activePlatform);

  return (
    <div className="space-y-5">
      {/* Search + Topic Chips */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Topic Keywords / Tags
        </label>
        <form onSubmit={handleSubmit} className="mt-2 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder='Enter keywords or tags (e.g. "latest AI updates", "robotics")...'
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Refresh Feed
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {QUICK_TOPICS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTopic(t);
                setActivePlatform("All");
                loadFeed(t);
              }}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                topic.toLowerCase() === t.toLowerCase()
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Live Source Health Badges */}
        {sources.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Live Sources:
            </span>
            {sources.map((s) => (
              <span
                key={s.platform}
                title={s.note || ""}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  s.ok && s.count > 0
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : s.ok
                    ? "border-slate-200 bg-slate-50 text-slate-600"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                {s.ok && s.count > 0 ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : s.ok ? (
                  <span className="h-2 w-2 rounded-full bg-slate-400" />
                ) : (
                  <XCircle className="h-3 w-3" />
                )}
                {s.platform}: {s.ok ? s.count : s.note || "unavailable"}
              </span>
            ))}
            {cached && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">
                Cached (3m TTL)
              </span>
            )}
          </div>
        )}
      </div>

      {/* Platform Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(["All", "Mastodon", "Hacker News", "Dev.to", "Lemmy"] as const).map((plat) => {
          const count = plat === "All" ? items.length : items.filter((i) => i.platform === plat).length;
          return (
            <button
              key={plat}
              type="button"
              onClick={() => setActivePlatform(plat)}
              className={`rounded-full border px-3.5 py-1 text-xs font-semibold transition ${
                activePlatform === plat
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {plat} ({count})
            </button>
          );
        })}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* Unified Scrollable Feed */}
      {loading ? (
        <div className="flex h-52 items-center justify-center rounded-2xl border border-slate-200 bg-white text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
          Fetching live content across Mastodon, Hacker News, Dev.to &amp; Lemmy...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No live items returned for this filter. Try another keyword or switch back to <strong>All</strong>.
        </div>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2">
          {filteredItems.map((item) => {
            const style = PLATFORM_STYLES[item.platform];
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-indigo-300 hover:shadow-md"
              >
                {item.imageUrl && (
                  <div className="h-44 w-full overflow-hidden bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  </div>
                )}

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${style.badge}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                      {item.platform}
                    </span>
                    <span className="text-[11px] text-slate-400">{timeAgo(item.publishedAt)}</span>
                  </div>

                  <h3 className="mt-2.5 line-clamp-2 text-sm font-bold leading-snug text-slate-900">
                    {item.title}
                  </h3>
                  {item.snippet && item.snippet !== item.title && (
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-600">
                      {item.snippet}
                    </p>
                  )}

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-800">{item.author}</p>
                      <p className="truncate text-[11px] text-slate-400">
                        {item.authorHandle ? `${item.authorHandle} · ` : ""}
                        {item.metrics || ""}
                      </p>
                    </div>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                    >
                      View Original <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
