# NESCA Global — Round 1 Screening Note
**Candidate:** Abhijeet Miskin · B.E. ECE (2027), KLE Technological University  
**GitHub:** https://github.com/abhijeetmiskin · **Email:** abhijeetmiskin24@gmail.com

---

## 1. Approach & Architecture Decisions

Both prototypes live in one clean **Next.js (App Router, TypeScript, Tailwind CSS)** web application with server-side API proxy routes (`/api/geocode`, `/api/nearby`, `/api/feed`). Proxying through Next.js API routes solves browser CORS restrictions, keeps custom `User-Agent` headers compliant with provider policies, and enables a lightweight **in-memory TTL cache** (5 min for POIs, 10 min for geocoding, 3 min for social feeds) to protect free public endpoints.

### Scenario 1: Live Nearby Marketplace
- **Location:** Supports both one-click browser geolocation (`navigator.geolocation` + Nominatim reverse geocoding) and manual area/city lookup (Nominatim forward geocoding). Quick preset chips (Indiranagar Bengaluru, Baner Pune, Hitech City Hyderabad, Vidyanagar Hubballi) make evaluation effortless.
- **Plain-language intent parsing (`src/lib/intent.ts`):** Converts phrases like `"pharmacies near me"`, `"coffee"`, or `"EV charging"` into structured OpenStreetMap tags (`amenity=pharmacy`, `amenity=cafe`, etc.), falling back to case-insensitive name/amenity regex search for arbitrary queries.
- **Live data & map:** Queries the **OpenStreetMap Overpass API** for real nodes/ways/relations within 1–10 km, computes exact **Haversine distances**, deduplicates entries, and renders numbered **Leaflet** pins alongside sorted cards with hours, phone, website, and map links.

### Scenario 2: Topic-Based Social Feed
- **Multi-source retrieval (`src/app/api/feed/route.ts`):** Parallel isolated fetchers across **four distinct public platforms** (all verified live, zero-auth, TOS-compliant):
  1. **Mastodon** — official public hashtag timeline API (`mastodon.social/api/v1/timelines/tag/...`) returning real posts, handles, media thumbnails/cards, timestamps, and fav/boost counts.
  2. **Hacker News** — official Algolia Search API (`hn.algolia.com`) ordered by recency (`search_by_date`).
  3. **Dev.to** — official public REST API (`dev.to/api/articles`) filtered by topic tag, including cover images and author handles.
  4. **Lemmy** — federated community platform API (`lemmy.world/api/v3/search`) providing Reddit-style discussions, thumbnails, community names, and timestamps.
- **Unified feed:** Merges results sorted by publication timestamp with platform filter chips, creator attribution, relative timestamps, and direct **View Original** links.

---

## 2. Problem-Solving, Restrictions & Trade-Offs

- **Avoiding paid API billing & access walls:** Google Places API requires billing activation, and Instagram/Facebook/X restrict unauthenticated scraping or require paid API tiers. I chose **OpenStreetMap (Nominatim + Overpass)** and **Bluesky / Hacker News / Dev.to / Reddit** to stay 100% compliant with terms of service while delivering genuine, fresh real-world data.
- **Handling Overpass free-tier instability:** Public Overpass servers intermittently return HTTP 429/504 under load. I added **3-mirror automatic fallback** (`overpass-api.de`, `overpass.kumi.systems`, `lz4.overpass-api.de`), per-request timeouts, and explicit diagnostic messages showing which mirror served the data or failed.
- **Avoiding broken map markers in Next.js:** Default Leaflet PNG markers break under bundled paths, so I rendered crisp custom SVG/HTML `divIcon` numbered markers synced bidirectionally with the results list.
- **Switching from blocked Bluesky/Reddit endpoints to open federated APIs:** During live integration testing, both `public.api.bsky.app/xrpc/app.bsky.feed.searchPosts` and `reddit.com/search.json` returned `HTTP 403` to unauthenticated server-side requests. Rather than trying to bypass restrictions or fake posts, I switched to **Mastodon** and **Lemmy** alongside **Hacker News** and **Dev.to** — giving **4/4 live, permitted, real-data platforms** while keeping graceful per-source status badges (`Mastodon: 12`, `HN: 12`, `Dev.to: 12`, `Lemmy: 10`).

---

## 3. Use of AI Tools
I used AI coding assistance (**Antigravity**) to accelerate Next.js scaffolding, TypeScript type definitions, Tailwind UI layout, and drafting boilerplate API route wrappers. I reviewed the architecture, API endpoint choices, Overpass query sanitization, Haversine distance logic, error handling, and trade-offs so I can explain and modify every line of code.

---

## 4. Limitations & What Would Break at Scale
- **In-memory cache resets & isn't shared:** Moving to multi-instance deployment requires **Redis** or edge KV caching with spatial geohash keys (for POIs) and tag-normalized keys (for feeds).
- **OSM data completeness & freshness:** In India, smaller local shops, accurate opening hours, and ratings/reviews are far sparser on OpenStreetMap than on Google Places. Adding a metered Google Places or Mappls layer (with caching + budget guards) would significantly improve local commerce quality.
- **Public Overpass & Reddit limits:** High concurrent traffic would quickly exhaust public Overpass mirrors and Reddit JSON endpoints. Production requires self-hosted OSM/PostGIS or a paid Places API, plus official OAuth/API apps (YouTube Data API v3, Reddit OAuth, Meta Graph API for approved partner content).
- **Rule-based intent parsing:** Keyword matching handles common requests cleanly, but nuanced queries (e.g., *"24-hour paediatric clinic with parking"*) would benefit from a lightweight LLM intent extractor returning structured filters.
- **Deduplication & ranking:** The unified social feed sorts strictly by timestamp; adding semantic deduplication (near-identical news links across HN/Bluesky/Dev.to) and relevance scoring would make discovery much cleaner.

---

## 5. Business Thinking
- **Scenario 1 — Nearby Marketplace:** Serves urban consumers, travelers, and hyperlocal SMBs who lack a unified intent-first discovery experience. **Monetization:** Featured local listings (CPC/CPM), verified merchant subscriptions with live inventory/slot booking, and B2B lead-gen commissions (pharmacies, diagnostics, EV charging, salons).
- **Scenario 2 — Topic-Based Social Feed:** Solves fragmented monitoring for founders, researchers, investors, and enthusiasts tired of jumping across 4+ apps to track fast-moving niches (AI, robotics, policy). **Monetization:** Freemium Pro subscriptions (saved topics, email/Slack digests, semantic alerts, ad-free reader), team intelligence seats, and API syndication.
