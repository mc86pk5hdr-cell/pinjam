import { useState } from "react";
import { MapPin, LocateFixed, X, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiUrl } from "@/lib/api";

interface LocationPickerModalProps {
  open: boolean;
  current: string;
  onConfirm: (area: string) => void;
  onClose: () => void;
}

type GpsStatus = "idle" | "locating" | "geocoding" | "success" | "error";

export function LocationPickerModal({ open, current, onConfirm, onClose }: LocationPickerModalProps) {
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>("idle");
  const [gpsArea, setGpsArea] = useState("");
  const [gpsError, setGpsError] = useState("");
  const [manual, setManual] = useState(current);

  if (!open) return null;

  const activeArea = gpsStatus === "success" ? gpsArea : manual.trim();
  const canConfirm = activeArea.length >= 2;

  const handleDetect = () => {
    if (!navigator.geolocation) {
      setGpsStatus("error");
      setGpsError("Your browser doesn't support location access.");
      return;
    }

    setGpsStatus("locating");
    setGpsError("");
    setGpsArea("");

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setGpsStatus("geocoding");
        try {
          const res = await fetch(apiUrl("/geocode/reverse"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error ?? "Could not determine your area");
          setGpsArea(data.area);
          setManual(data.area);
          setGpsStatus("success");
        } catch (err: any) {
          setGpsStatus("error");
          setGpsError(err.message ?? "Could not get your location. Please type it below.");
        }
      },
      (err) => {
        setGpsStatus("error");
        if (err.code === 1) {
          setGpsError("Location access was denied. You can type your area below instead.");
        } else if (err.code === 2) {
          setGpsError("Your location is currently unavailable. Please type your area below.");
        } else {
          setGpsError("Location request timed out. Please type your area below.");
        }
      },
      { timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleConfirm = () => {
    if (canConfirm) {
      onConfirm(activeArea);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md bg-card border border-card-border rounded-2xl shadow-2xl p-6 space-y-5">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-primary" />
            <h2 className="text-base font-semibold text-foreground">Set your location</h2>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-muted-foreground">
          We only show the general area (district/town) — never your exact address.
        </p>

        {/* GPS detect button */}
        <button
          onClick={handleDetect}
          disabled={gpsStatus === "locating" || gpsStatus === "geocoding"}
          className="w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl border border-border bg-background hover:bg-muted/50 transition-colors disabled:opacity-60 disabled:cursor-not-allowed text-sm font-medium"
        >
          {gpsStatus === "locating" || gpsStatus === "geocoding" ? (
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
          ) : (
            <LocateFixed className="w-4 h-4 text-primary" />
          )}
          {gpsStatus === "locating" ? "Detecting your location…" :
           gpsStatus === "geocoding" ? "Looking up your area…" :
           "Use my current location"}
        </button>

        {/* GPS feedback */}
        {gpsStatus === "success" && (
          <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2.5">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>Detected: <strong>{gpsArea}</strong></span>
          </div>
        )}
        {gpsStatus === "error" && (
          <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2.5">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{gpsError}</span>
          </div>
        )}

        {/* Manual fallback */}
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
            Or type your general area
          </label>
          <input
            type="text"
            value={manual}
            onChange={(e) => { setManual(e.target.value); if (gpsStatus === "success") setGpsStatus("idle"); }}
            placeholder="e.g. Gadong, Kuala Belait, Petaling Jaya…"
            className="w-full text-sm px-3 py-2.5 rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
          />
          <p className="text-xs text-muted-foreground mt-1">
            Enter a district, town, or neighbourhood — not a full address.
          </p>
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-1">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button className="flex-1" disabled={!canConfirm} onClick={handleConfirm}>
            Confirm location
          </Button>
        </div>
      </div>
    </div>
  );
}
