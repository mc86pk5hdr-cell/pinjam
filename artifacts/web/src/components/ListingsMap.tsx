import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type { Listing } from "@/context/ListingsContext";
import type { LatLng } from "@/lib/geo";

interface ListingsMapProps {
  /** Listings to plot — only those with latitude/longitude are shown. */
  listings: Listing[];
  /** Center the map / draw the radius circle here (e.g. the user's location). */
  center?: LatLng | null;
  /** Radius circle in km (only drawn when center is provided). */
  radiusKm?: number;
  onMarkerClick?: (id: string) => void;
}

const DEFAULT_CENTER: LatLng = { lat: 3.139, lng: 101.6869 }; // Kuala Lumpur

export function ListingsMap({ listings, center, radiusKm, onMarkerClick }: ListingsMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const layerRef = useRef<any>(null);
  const onClickRef = useRef(onMarkerClick);
  onClickRef.current = onMarkerClick;

  // Initialize the map once.
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;

      const initial = center ?? DEFAULT_CENTER;
      const map = L.map(containerRef.current, {
        center: [initial.lat, initial.lng],
        zoom: 11,
        scrollWheelZoom: false,
      });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);
      mapRef.current = map;
      layerRef.current = L.layerGroup().addTo(map);
    }, 50);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerRef.current = null;
      }
    };
  }, []);

  // Redraw markers, the user marker, and the radius circle when inputs change.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !mapRef.current || !layerRef.current) return;
      const group = layerRef.current;
      group.clearLayers();

      const withCoords = listings.filter(
        (l) => l.latitude != null && l.longitude != null
      );

      const bounds: [number, number][] = [];

      for (const l of withCoords) {
        const lat = l.latitude as number;
        const lng = l.longitude as number;
        const marker = L.circleMarker([lat, lng], {
          radius: 9,
          color: "#ffffff",
          weight: 2,
          fillColor: l.imageColor || "#6366f1",
          fillOpacity: 1,
        });
        marker.bindPopup(
          `<strong>${escapeHtml(l.title)}</strong><br/>${escapeHtml(l.location)}`
        );
        marker.on("click", () => onClickRef.current?.(l.id));
        marker.addTo(group);
        bounds.push([lat, lng]);
      }

      // User location marker + radius circle
      if (center) {
        L.circleMarker([center.lat, center.lng], {
          radius: 7,
          color: "#ffffff",
          weight: 2,
          fillColor: "#2563eb",
          fillOpacity: 1,
        })
          .bindPopup("You are here")
          .addTo(group);

        if (radiusKm && radiusKm > 0) {
          const circle = L.circle([center.lat, center.lng], {
            radius: radiusKm * 1000,
            color: "#2563eb",
            fillColor: "#2563eb",
            fillOpacity: 0.08,
            weight: 1.5,
          });
          circle.addTo(group);
          mapRef.current.fitBounds(circle.getBounds(), { padding: [20, 20] });
          return;
        }
        bounds.push([center.lat, center.lng]);
      }

      if (bounds.length > 1) {
        mapRef.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
      } else if (bounds.length === 1) {
        mapRef.current.setView(bounds[0], 13);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [listings, center, radiusKm]);

  return <div ref={containerRef} className="w-full h-[60vh] rounded-2xl overflow-hidden border border-card-border z-0" />;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
