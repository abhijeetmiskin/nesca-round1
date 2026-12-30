"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import type { NearbyPlace } from "@/app/api/nearby/route";

type Props = {
  center: [number, number];
  places: NearbyPlace[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

export default function MarketplaceMap({ center, places, selectedId, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const userIcon = L.divIcon({
      className: "",
      html: `<div style="width:16px;height:16px;border-radius:9999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 0 0 4px rgba(37,99,235,0.28);"></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });
    L.marker(center, { icon: userIcon })
      .bindPopup("<strong>Your selected location</strong>")
      .addTo(layer);

    const bounds: L.LatLngExpression[] = [center];

    places.forEach((place, idx) => {
      const isSelected = place.id === selectedId;
      const pinIcon = L.divIcon({
        className: "",
        html: `<div style="min-width:26px;height:26px;padding:0 6px;border-radius:9999px;background:${isSelected ? "#0f172a" : "#059669"};color:#fff;font-weight:700;font-size:11px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(15,23,42,0.35);">${idx + 1}</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      const marker = L.marker([place.lat, place.lon], { icon: pinIcon })
        .bindPopup(
          `<div style="font-family:system-ui,sans-serif;min-width:160px;">
            <div style="font-weight:700;font-size:13px;color:#0f172a;">${place.name}</div>
            <div style="font-size:11px;color:#475569;margin-top:2px;">${place.category} · ${place.distanceKm} km away</div>
            ${place.address ? `<div style="font-size:11px;color:#64748b;margin-top:4px;">${place.address}</div>` : ""}
          </div>`
        )
        .on("click", () => onSelect(place.id))
        .addTo(layer);

      if (isSelected) {
        marker.openPopup();
      }
      bounds.push([place.lat, place.lon]);
    });

    if (bounds.length > 1) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 15 });
    } else {
      map.setView(center, 14);
    }
  }, [center, places, selectedId, onSelect]);

  return (
    <div
      ref={containerRef}
      className="h-[420px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm lg:h-[560px]"
    />
  );
}
