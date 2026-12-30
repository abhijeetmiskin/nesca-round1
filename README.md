# NESCA Global — Round 1 Screening Task

Working prototypes for **both** scenarios in the Founding Engineer, AI & Technology screening brief — built with **100% live real-time public data** and **zero dummy listings** or paid API keys.

- **Scenario 1 — Live Nearby Marketplace:** Browser geolocation + manual area search (**Nominatim**) + plain-language intent parsing + real live POIs (**OpenStreetMap Overpass API** with multi-mirror fallback) + interactive **Leaflet** map and distance-sorted cards.
- **Scenario 2 — Topic-Based Social Feed:** Unified scrollable home feed combining live content from **Mastodon** (public hashtag timeline API), **Hacker News** (Algolia Search API), **Dev.to** (public REST API), and **Lemmy** (public federated search API).

## Setup & Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. No API keys or `.env` variables are required.

## Production Build

```bash
npm run build
npm start
```

## Write-Up
See [`WRITEUP.md`](./WRITEUP.md) for the full 1–2 page note covering approach, problem-solving, trade-offs, AI usage, limitations, and business thinking.
