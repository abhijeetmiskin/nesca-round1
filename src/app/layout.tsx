import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NESCA Global — Round 1 Screening Prototypes",
  description:
    "Live Nearby Marketplace (OpenStreetMap Overpass/Nominatim) & Multi-Platform Topic Social Feed (Mastodon, Hacker News, Dev.to, Lemmy).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
