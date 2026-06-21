import { useState } from "react";
import { useRoute, useLocation } from "wouter";
import { ChevronLeft, Check, MapPin, Pencil } from "lucide-react";
import { ALL_CATEGORIES, PRICING_TYPES } from "@workspace/shared";
import type { RentalPricingType } from "@workspace/shared";
import { useListings } from "@/context/ListingsContext";
import { useAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { LocationPickerModal } from "@/components/LocationPickerModal";

export default function EditListingPage() {
  const [, params] = useRoute("/listing/:id/edit");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { getListingById, updateListing } = useListings();

  const listing = getListingById(params?.id ?? "");

  const [title, setTitle] = useState(listing?.title ?? "");
  const [description, setDescription] = useState(listing?.description ?? "");
  const [category, setCategory] = useState(listing?.category ?? "");
  const [location, setLocation] = useState(listing?.location ?? "");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    listing?.latitude != null && listing?.longitude != null
      ? { lat: listing.latitude, lng: listing.longitude }
      : null
  );
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [pricingType, setPricingType] = useState<RentalPricingType>((listing?.rentalPricingType as RentalPricingType) ?? "daily");
  const [price, setPrice] = useState(String(listing?.rentalPrice ?? ""));
  const [replacementValue, setReplacementValue] = useState(
    listing?.replacementValue != null ? String(listing.replacementValue) : ""
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  if (!user) {
    navigate("/auth/login?redirect=/profile");
    return null;
  }

  if (!listing) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="flex items-center justify-center py-32 text-center">
          <div>
            <div className="text-5xl mb-4">😕</div>
            <h2 className="text-lg font-semibold mb-2">Listing not found</h2>
            <button onClick={() => navigate("/profile")} className="text-primary hover:underline text-sm">
              Back to profile
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (listing.ownerId !== user.id && listing.ownerId !== "user_me") {
    navigate("/profile");
    return null;
  }

  const isValid =
    title.trim().length >= 3 &&
    description.trim().length >= 10 &&
    !!category &&
    location.trim().length >= 2 &&
    parseFloat(price) > 0;

  const handleSave = async () => {
    if (!isValid) return;
    setSaving(true);
    setError("");
    try {
      await updateListing(listing.id, {
        title: title.trim(),
        description: description.trim(),
        category,
        rentalPricingType: pricingType,
        rentalPrice: parseFloat(price),
        replacementValue:
          replacementValue.trim() !== "" && parseFloat(replacementValue) > 0
            ? parseFloat(replacementValue)
            : null,
        location: location.trim(),
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
      });
      setSaved(true);
      setTimeout(() => navigate("/profile"), 1600);
    } catch (e: any) {
      setError(e.message ?? "Failed to save changes");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <LocationPickerModal
        open={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        onConfirm={(area, c) => {
          setLocation(area);
          setCoords(c ?? null);
        }}
        initialValue={location}
      />
      <Navbar />
      <div className="max-w-2xl mx-auto px-4 py-6">
        <button onClick={() => navigate("/profile")} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors">
          <ChevronLeft className="w-4 h-4" />
          Back to profile
        </button>

        <h1 className="text-2xl font-bold text-foreground mb-6">Edit Listing</h1>

        <div className="space-y-5">
          {/* Details */}
          <div className="bg-card border border-card-border rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-foreground">Item Details</h2>

            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Title <span className="text-destructive">*</span></label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={80}
                className="w-full text-sm px-3 py-2.5 rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              />
              <p className="text-xs text-muted-foreground mt-1 text-right">{title.length}/80</p>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Description <span className="text-destructive">*</span></label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                maxLength={1000}
                className="w-full text-sm px-3 py-2.5 rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary resize-none"
              />
              <p className="text-xs text-muted-foreground mt-1 text-right">{description.length}/1000</p>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Category <span className="text-destructive">*</span></label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full text-sm px-3 py-2.5 rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              >
                <option value="">Select a category…</option>
                {ALL_CATEGORIES.filter((c) => !c.parent).map((c) => (
                  <optgroup key={c.slug} label={c.label}>
                    <option value={c.slug}>{c.label}</option>
                    {ALL_CATEGORIES.filter((sub) => sub.parent === c.slug).map((sub) => (
                      <option key={sub.slug} value={sub.slug}>{"\u00A0\u00A0"}{sub.label}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Location <span className="text-destructive">*</span></label>
              {location ? (
                <button
                  type="button"
                  onClick={() => setShowLocationModal(true)}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-border bg-background hover:bg-muted text-sm transition-colors text-left"
                >
                  <MapPin className="w-4 h-4 text-primary flex-shrink-0" />
                  <span className="flex-1 text-foreground">{location}</span>
                  <Pencil className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowLocationModal(true)}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-dashed border-border bg-background hover:bg-muted text-sm transition-colors"
                >
                  <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  <span className="text-muted-foreground">Set your general area…</span>
                </button>
              )}
            </div>

          </div>

          {/* Pricing */}
          <div className="bg-card border border-card-border rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-foreground">Pricing</h2>

            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Pricing Type</label>
              <div className="grid grid-cols-3 gap-2">
                {PRICING_TYPES.map((pt) => (
                  <button
                    key={pt.value}
                    type="button"
                    onClick={() => setPricingType(pt.value)}
                    className={`py-2 px-3 rounded-lg border text-sm font-medium transition-all ${
                      pricingType === pt.value
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background border-border hover:border-primary/50"
                    }`}
                  >
                    {pt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                Price per {PRICING_TYPES.find((p) => p.value === pricingType)?.unit} <span className="text-destructive">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-medium">$</span>
                <input
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  min="1"
                  step="0.01"
                  className="w-full text-sm pl-7 pr-4 py-2.5 rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                Replacement value <span className="text-muted-foreground/70">(optional)</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-medium">$</span>
                <input
                  type="number"
                  value={replacementValue}
                  onChange={(e) => setReplacementValue(e.target.value)}
                  placeholder="0.00"
                  min="0"
                  step="0.01"
                  className="w-full text-sm pl-7 pr-4 py-2.5 rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                The item's full value. Late fees never exceed this amount.
              </p>
            </div>
          </div>

          {error && (
            <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-xl px-4 py-3">
              {error}
            </div>
          )}

          {saved ? (
            <div className="bg-amber-50 border border-amber-200 text-amber-700 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-500 rounded-xl px-4 py-3 text-sm font-medium flex items-center gap-2">
              <Check className="w-4 h-4" />
              Changes saved! Your listing will be reviewed again before going live. Redirecting…
            </div>
          ) : (
            <Button onClick={handleSave} disabled={!isValid || saving} size="lg" className="w-full gap-2">
              {saving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Saving…
                </>
              ) : "Save Changes"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
