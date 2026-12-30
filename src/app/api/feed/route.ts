import { NextRequest, NextResponse } from "next/server";
import { getCached, setCached } from "@/lib/cache";

export type SocialPlatform = "Mastodon" | "Hacker News" | "Dev.to" | "Lemmy";

export type FeedItem = {
  id: string;
  platform: SocialPlatform;
  title: string;
  snippet: string;
  author: string;
  authorHandle?: string;
  url: string;
  imageUrl?: string | null;
  publishedAt: string;
  metrics?: string;
};

export type SourceStatus = {
  platform: SocialPlatform;
  ok: boolean;
  count: number;
  note?: string;
};

const USER_AGENT = "NESCA-Round1-SocialFeed/1.0 (https://github.com/abhijeetmiskin)";

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&amp;/gi, "&");
}

function stripHtml(html: string): string {
  const withoutTags = html.replace(/<[^>]*>/g, " ");
  return decodeEntities(withoutTags).replace(/\s+/g, " ").trim();
}

function extractPrimaryTag(query: string): string {
  const tokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\s,]/g, " ")
    .split(/[\s,]+/)
    .filter((w) => w.length >= 2 && !["latest", "updates", "update", "news", "and", "the", "for", "new"].includes(w));
  return tokens[0] || "ai";
}

async function fetchMastodon(query: string): Promise<{ items: FeedItem[]; status: SourceStatus }> {
  try {
    const tag = extractPrimaryTag(query);
    const url = `https://mastodon.social/api/v1/timelines/tag/${encodeURIComponent(tag)}?limit=12`;
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) {
      return {
        items: [],
        status: { platform: "Mastodon", ok: false, count: 0, note: `HTTP ${res.status}` },
      };
    }
    const posts = (await res.json()) as Array<{
      id: string;
      url: string;
      content: string;
      created_at: string;
      favourites_count?: number;
      reblogs_count?: number;
      account?: { display_name?: string; acct?: string; username?: string };
      media_attachments?: Array<{ type?: string; preview_url?: string; url?: string }>;
      card?: { image?: string | null };
    }>;

    const items: FeedItem[] = posts.map((p) => {
      const text = stripHtml(p.content || "");
      const mediaThumb =
        p.media_attachments?.find((m) => m.preview_url || (m.type === "image" && m.url))?.preview_url ||
        p.card?.image ||
        null;
      const acct = p.account?.acct || p.account?.username || "mastodon_user";

      return {
        id: `masto-${p.id}`,
        platform: "Mastodon",
        title: text.length > 105 ? `${text.slice(0, 102)}...` : text || `#${tag} post on Mastodon`,
        snippet: text.slice(0, 240),
        author: p.account?.display_name || acct,
        authorHandle: `@${acct}`,
        url: p.url,
        imageUrl: mediaThumb,
        publishedAt: p.created_at || new Date().toISOString(),
        metrics: `${p.favourites_count ?? 0} favs · ${p.reblogs_count ?? 0} boosts`,
      };
    });

    return { items, status: { platform: "Mastodon", ok: true, count: items.length, note: `#${tag}` } };
  } catch (err) {
    return {
      items: [],
      status: {
        platform: "Mastodon",
        ok: false,
        count: 0,
        note: err instanceof Error ? err.message : "Request failed",
      },
    };
  }
}

async function fetchHackerNews(query: string): Promise<{ items: FeedItem[]; status: SourceStatus }> {
  try {
    const url = `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=12`;
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) {
      return {
        items: [],
        status: { platform: "Hacker News", ok: false, count: 0, note: `HTTP ${res.status}` },
      };
    }
    const data = await res.json();
    const hits = (data.hits || []) as Array<{
      objectID: string;
      title?: string;
      story_text?: string;
      url?: string;
      author?: string;
      created_at?: string;
      points?: number;
      num_comments?: number;
    }>;

    const items: FeedItem[] = hits.map((h) => ({
      id: `hn-${h.objectID}`,
      platform: "Hacker News",
      title: decodeEntities(h.title || "Hacker News Story").trim(),
      snippet: h.story_text
        ? stripHtml(h.story_text).slice(0, 220)
        : `Shared on Hacker News discussion (${h.num_comments ?? 0} comments).`,
      author: h.author || "hn_user",
      url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
      imageUrl: null,
      publishedAt: h.created_at || new Date().toISOString(),
      metrics: `${h.points ?? 0} pts · ${h.num_comments ?? 0} comments`,
    }));

    return { items, status: { platform: "Hacker News", ok: true, count: items.length } };
  } catch (err) {
    return {
      items: [],
      status: {
        platform: "Hacker News",
        ok: false,
        count: 0,
        note: err instanceof Error ? err.message : "Request failed",
      },
    };
  }
}

async function fetchDevTo(query: string): Promise<{ items: FeedItem[]; status: SourceStatus }> {
  try {
    const tag = extractPrimaryTag(query);
    const url = `https://dev.to/api/articles?tag=${encodeURIComponent(tag)}&per_page=12`;
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) {
      return {
        items: [],
        status: { platform: "Dev.to", ok: false, count: 0, note: `HTTP ${res.status}` },
      };
    }
    const articles = (await res.json()) as Array<{
      id: number;
      title: string;
      description: string;
      url: string;
      cover_image?: string | null;
      social_image?: string | null;
      published_at: string;
      positive_reactions_count?: number;
      comments_count?: number;
      user?: { name?: string; username?: string };
    }>;

    const items: FeedItem[] = articles.map((a) => ({
      id: `devto-${a.id}`,
      platform: "Dev.to",
      title: decodeEntities(a.title).trim(),
      snippet: decodeEntities(a.description || "").trim(),
      author: a.user?.name || a.user?.username || "Dev.to Author",
      authorHandle: a.user?.username ? `@${a.user.username}` : undefined,
      url: a.url,
      imageUrl: a.cover_image || a.social_image || null,
      publishedAt: a.published_at || new Date().toISOString(),
      metrics: `${a.positive_reactions_count ?? 0} reactions · ${a.comments_count ?? 0} comments`,
    }));

    return { items, status: { platform: "Dev.to", ok: true, count: items.length, note: `#${tag}` } };
  } catch (err) {
    return {
      items: [],
      status: {
        platform: "Dev.to",
        ok: false,
        count: 0,
        note: err instanceof Error ? err.message : "Request failed",
      },
    };
  }
}

async function fetchLemmy(query: string): Promise<{ items: FeedItem[]; status: SourceStatus }> {
  try {
    const cleanQuery = query
      .replace(/\b(latest|updates|update|news)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim() || query;
    const url = `https://lemmy.world/api/v3/search?q=${encodeURIComponent(cleanQuery)}&type_=Posts&sort=New&limit=10`;
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) {
      return {
        items: [],
        status: { platform: "Lemmy", ok: false, count: 0, note: `HTTP ${res.status}` },
      };
    }
    const data = await res.json();
    const posts = (data.posts || []) as Array<{
      post: {
        id: number;
        name: string;
        body?: string;
        url?: string;
        thumbnail_url?: string;
        ap_id: string;
        published: string;
      };
      creator?: { name?: string };
      community?: { name?: string };
      counts?: { score?: number; comments?: number };
    }>;

    const terms = cleanQuery
      .toLowerCase()
      .split(/[\s,]+/)
      .filter((t) => t.length >= 2);
    const wordRegex =
      terms.length > 0
        ? new RegExp(`\\b(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "i")
        : null;

    const filtered = wordRegex
      ? posts.filter((entry) =>
          wordRegex.test(`${entry.post.name} ${entry.post.body || ""} ${entry.community?.name || ""}`)
        )
      : posts;

    const items: FeedItem[] = filtered.map((entry) => ({
      id: `lemmy-${entry.post.id}`,
      platform: "Lemmy",
      title: decodeEntities(entry.post.name).trim(),
      snippet: entry.post.body
        ? stripHtml(entry.post.body).slice(0, 220)
        : `Posted in !${entry.community?.name || "community"} on Lemmy.`,
      author: `!${entry.community?.name || "lemmy"}`,
      authorHandle: entry.creator?.name ? `@${entry.creator.name}` : undefined,
      url: entry.post.ap_id || entry.post.url || "https://lemmy.world",
      imageUrl: entry.post.thumbnail_url || null,
      publishedAt: entry.post.published || new Date().toISOString(),
      metrics: `${entry.counts?.score ?? 0} score · ${entry.counts?.comments ?? 0} comments`,
    }));

    return { items, status: { platform: "Lemmy", ok: true, count: items.length } };
  } catch (err) {
    return {
      items: [],
      status: {
        platform: "Lemmy",
        ok: false,
        count: 0,
        note: err instanceof Error ? err.message : "Request failed",
      },
    };
  }
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() || "latest AI updates";
  const cacheKey = `feed:${q.toLowerCase()}`;
  const cached = getCached<{ items: FeedItem[]; sources: SourceStatus[]; query: string }>(cacheKey);

  if (cached) {
    return NextResponse.json({ ...cached, cached: true });
  }

  const results = await Promise.all([
    fetchMastodon(q),
    fetchHackerNews(q),
    fetchDevTo(q),
    fetchLemmy(q),
  ]);

  const items = results
    .flatMap((r) => r.items)
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  const sources = results.map((r) => r.status);
  const payload = { items, sources, query: q };

  setCached(cacheKey, payload, 3 * 60 * 1000);
  return NextResponse.json({ ...payload, cached: false });
}
