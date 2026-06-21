import { useState, useEffect, useRef } from "react";
import { MapPin, Locate, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiUrl } from "@/lib/api";
import "leaflet/dist/leaflet.css";

type Status = "idle" | "detecting" | "geocoding" | "success" | "error";

interface AreaResult {
  area: string;
  lat: number;
  lng: number;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onConfirm: (area: string, coords?: { lat: number; lng: number }) => void;
  initialValue?: string;
}

export function LocationPickerModal({ open, onClose, onConfirm, initialValue = "" }: Props) {
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState<AreaResult | null>(null);
  const [manualInput, setManualInput] = useState(initialValue);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const leafletMapRef = useRef<any>(null);

  useEffect(() => {
    if (open) {
      setStatus("idle");
      setErrorMsg("");
      setResult(null);
      setManualInput(initialValue);
    }
  }, [open]);

  useEffect(() => {
    if (!result || !open) {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
      return;
    }

    const timer = setTimeout(async () => {
      if (!mapContainerRef.current) return;

      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }

      const L = (await import("leaflet")).default;

      const map = L.map(mapContainerRef.current, {
        center: [result.lat, result.lng],
        zoom: 11,
        zoomControl: true,
        attributionControl: true,
        scrollWheelZoom: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);

      L.circle([result.lat, result.lng], {
        radius: 30000,
        color: "#6366f1",
        fillColor: "#6366f1",
        fillOpacity: 0.15,
        weight: 2,
      }).addTo(map);

      leafletMapRef.current = map;
    }, 50);

    return () => {
      clearTimeout(timer);
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, [result, open]);

  const handleDetect = () => {
    setStatus("detecting");
    setErrorMsg("");
    setResult(null);

    if (!navigator.geolocation) {
      setStatus("error");
      setErrorMsg("Your browser doesn't support location detection.");
      return;
    }

    const onSuccess = async (pos: GeolocationPosition) => {
      setStatus("geocoding");
      try {
        const res = await fetch(apiUrl("/geocode/reverse"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Could not determine your area");
        setStatus("success");
        setResult(data);
        setManualInput(data.area);
      } catch (err: any) {
        setStatus("error");
        setErrorMsg(err.message ?? "Could not determine your area. Try typing it below.");
      }
    };

    const onError = (err: GeolocationPositionError, isRetry: boolean) => {
      // The fast network-based lookup sometimes fails where GPS succeeds —
      // retry once with high accuracy before giving up.
      if (err.code === err.POSITION_UNAVAILABLE && !isRetry) {
        navigator.geolocation.getCurrentPosition(
          onSuccess,
          (e) => onError(e, true),
          { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
        );
        return;
      }

      setStatus("error");
      if (err.code === err.PERMISSION_DENIED) {
        setErrorMsg("Location access was denied. Allow location for this site in your browser settings, or type your area below.");
      } else if (err.code === err.POSITION_UNAVAILABLE) {
        setErrorMsg("Couldn't get a location fix — your device's location service may be turned off. Turn it on and try again, or just type your area below.");
      } else if (err.code === err.TIMEOUT) {
        setErrorMsg("Location request timed out. Try again, or type your area below.");
      } else {
        setErrorMsg("Could not get your location. Please type your area below.");
      }
    };

    navigator.geolocation.getCurrentPosition(
      onSuccess,
      (e) => onError(e, false),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 }
    );
  };

  const confirmValue = manualInput.trim();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative bg-card border border-card-border rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-primary" />
            <h2 className="text-base font-semibold text-foreground">Set your location</h2>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-muted transition-colors"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <span>🔒</span>
            <span>We only save your general area — never your exact address.</span>
          </p>

          {/* Detect button */}
          <button
            onClick={handleDetect}
            disabled={status === "detecting" || status === "geocoding"}
            className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border border-border bg-background hover:bg-muted text-sm font-medium transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {status === "detecting" || status === "geocoding" ? (
              <>
                <div className="w-4 h-4 border-2 border-primary/40 border-t-primary rounded-full animate-spin" />
                {status === "detecting" ? "Getting your location…" : "Finding your area…"}
              </>
            ) : (
              <>
                <Locate className="w-4 h-4 text-primary" />
                Use my current location
              </>
            )}
          </button>

          {/* Error message */}
          {status === "error" && (
            <div className="text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2.5">
              {errorMsg}
            </div>
          )}

          {/* Detected area badge */}
          {status === "success" && result && (
            <div className="flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-lg px-3 py-2">
              <MapPin className="w-3.5 h-3.5 text-primary flex-shrink-0" />
              <span className="text-sm font-medium text-primary">{result.area}</span>
              <span className="text-xs text-muted-foreground ml-auto">General area</span>
            </div>
          )}

          {/* Leaflet map */}
          {status === "success" && (
            <div
              ref={mapContainerRef}
              className="w-full rounded-xl overflow-hidden border border-border"
              style={{ height: 190 }}
            />
          )}

          {/* Manual / edit input */}
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
              {status === "success"
                ? "Edit area name if needed"
                : "Or type your general area"}
            </label>
            <input
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="e.g. Gadong, Kuala Belait, Shah Alam…"
              className="w-full text-sm px-3 py-2.5 rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-5 pb-5">
          <Button variant="outline" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button
            onClick={() => {
              // Forward the detected area-level coords when the confirmed name
              // still matches what we detected; otherwise the user typed a
              // different area and the old coords would be stale.
              const coords =
                result && confirmValue === result.area
                  ? { lat: result.lat, lng: result.lng }
                  : undefined;
              onConfirm(confirmValue, coords);
              onClose();
            }}
            disabled={!confirmValue}
            className="flex-1"
          >
            Confirm Location
          </Button>
        </div>
      </div>
    </div>
  );
}
