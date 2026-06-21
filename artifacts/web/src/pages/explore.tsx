import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { Plus, List, Map as MapIcon, Locate } from "lucide-react";
import { EXPLORE_CATEGORIES, getCategoryDef } from "@workspace/shared";
import { useListings } from "@/context/ListingsContext";
import { Navbar } from "@/components/Navbar";
import { ListingCard } from "@/components/ListingCard";
import { ListingsMap } from "@/components/ListingsMap";
import { Button } from "@/components/ui/button";
import { ProfileCompletionBanner } from "@/components/ProfileCompletionBanner";
import { distanceKm, type LatLng } from "@/lib/geo";

function getSearchParams() {
  return new URLSearchParams(window.location.search);
}

export default function ExplorePage() {
  const { listings } = useListings();
  const [, navigate] = useLocation();

  const params = getSearchParams();
  const search = params.get("q") ?? "";
  const selectedCategory = params.get("cat") ?? null;

  function setSearch(q: string) {
    const p = getSearchParams();
    if (q) p.set("q", q); else p.delete("q");
    navigate(`/?${p.toString()}`, { replace: true });
  }

  function setSelectedCategory(cat: string | null) {
    const p = getSearchParams();
    if (cat) p.set("cat", cat); else p.delete("cat");
    navigate(`/?${p.toString()}`, { replace: true });
  }

  const filtered = useMemo(() => {
    return listings.filter((l) => {
      const matchSearch =
        !search ||
        l.title.toLowerCase().includes(search.toLowerCase()) ||
        l.location.toLowerCase().includes(search.toLowerCase()) ||
        l.description.toLowerCase().includes(search.toLowerCase());
      const matchCategory =
        !selectedCategory ||
        l.category === selectedCategory ||
        getCategoryDef(l.category).parent === selectedCategory;
      return matchSearch && matchCategory;
    });
  }, [listings, search, selectedCategory]);

  // Only show category chips for categories that actually have listings.
  // A parent category counts if any of its subcategories have listings.
  const presentCategorySlugs = useMemo(() => {
    const slugs = new Set<string>();
    for (const l of listings) {
      slugs.add(l.category);
      const parent = getCategoryDef(l.category).parent;
      if (parent) slugs.add(parent);
    }
    return slugs;
  }, [listings]);

  const visibleCategories = useMemo(
    () => EXPLORE_CATEGORIES.filter((cat) => presentCategorySlugs.has(cat.slug)),
    [presentCategorySlugs]
  );

  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [userLoc, setUserLoc] = useState<LatLng | null>(null);
  const [locStatus, setLocStatus] = useState<"idle" | "locating" | "denied">("idle");
  const [radiusKm, setRadiusKm] = useState(25);

  function locateMe() {
    if (!navigator.geolocation) {
      setLocStatus("denied");
      return;
    }
    setLocStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocStatus("idle");
      },
      () => setLocStatus("denied"),
      { enableHighAccuracy: false, timeout: 10000 }
    );
  }

  // Listings shown on the map: those with coords, optionally limited to the
  // distance radius from the user's location (haversine).
  const mappable = useMemo(
    () => filtered.filter((l) => l.latitude != null && l.longitude != null),
    [filtered]
  );

  const withinRadius = useMemo(() => {
    if (!userLoc) return mappable;
    return mappable.filter(
      (l) =>
        distanceKm(userLoc, { lat: l.latitude as number, lng: l.longitude as number }) <=
        radiusKm
    );
  }, [mappable, userLoc, radiusKm]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar onSearch={setSearch} searchValue={search} />

      <div className="max-w-7xl mx-auto px-4 py-6">
        <ProfileCompletionBanner />

        {/* Hero header */}
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Find anything to rent nearby</h1>
            <p className="text-muted-foreground text-sm mt-1">
              {filtered.length} {filtered.length === 1 ? "listing" : "listings"} available
            </p>
          </div>
          <div className="flex items-center gap-2">
            {/* List / Map toggle */}
            <div className="flex items-center rounded-lg border border-border bg-card p-0.5">
              <button
                onClick={() => setViewMode("list")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                  viewMode === "list"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <List className="w-4 h-4" />
                <span className="hidden sm:inline">List</span>
              </button>
              <button
                onClick={() => setViewMode("map")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                  viewMode === "map"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <MapIcon className="w-4 h-4" />
                <span className="hidden sm:inline">Map</span>
              </button>
            </div>
            <Link href="/add-listing">
              <Button className="gap-2 hidden sm:flex">
                <Plus className="w-4 h-4" />
                List an Item
              </Button>
            </Link>
          </div>
        </div>

        {/* Category chips */}
        <div className="flex gap-2 overflow-x-auto pb-3 mb-6 scrollbar-hide">
          <button
            onClick={() => setSelectedCategory(null)}
            className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-all ${
              !selectedCategory
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-foreground border-border hover:border-primary/50"
            }`}
          >
            All
          </button>
          {visibleCategories.map((cat) => (
            <button
              key={cat.slug}
              onClick={() => setSelectedCategory(selectedCategory === cat.slug ? null : cat.slug)}
              className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-all ${
                selectedCategory === cat.slug
                  ? "text-white border-transparent"
                  : "bg-card text-foreground border-border hover:border-primary/50"
              }`}
              style={
                selectedCategory === cat.slug
                  ? { backgroundColor: cat.color, borderColor: cat.color }
                  : undefined
              }
            >
              <CategoryEmoji icon={cat.icon} />
              {cat.label}
            </button>
          ))}
        </div>

        {/* Content */}
        {viewMode === "map" ? (
          <div className="space-y-4">
            {/* Map controls */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-card border border-card-border rounded-xl p-3">
              <Button
                variant="outline"
                size="sm"
                onClick={locateMe}
                disabled={locStatus === "locating"}
                className="gap-1.5 flex-shrink-0"
              >
                <Locate className="w-4 h-4" />
                {locStatus === "locating" ? "Locating…" : userLoc ? "Update location" : "Use my location"}
              </Button>

              {userLoc ? (
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <span className="text-sm text-muted-foreground whitespace-nowrap">
                    Within <span className="font-medium text-foreground">{radiusKm} km</span>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={100}
                    value={radiusKm}
                    onChange={(e) => setRadiusKm(Number(e.target.value))}
                    className="flex-1 accent-primary"
                  />
                  <span className="text-sm text-muted-foreground whitespace-nowrap">
                    {withinRadius.length} {withinRadius.length === 1 ? "listing" : "listings"}
                  </span>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {locStatus === "denied"
                    ? "Location unavailable — showing all mapped listings."
                    : "Share your location to filter listings by distance."}
                </p>
              )}
            </div>

            <ListingsMap
              listings={withinRadius}
              center={userLoc}
              radiusKm={userLoc ? radiusKm : undefined}
              onMarkerClick={(id) => navigate(`/listing/${id}`)}
            />

            {mappable.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">
                None of these listings have a map location yet.
              </p>
            )}

            {/* Listings within view */}
            {withinRadius.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4 pt-2">
                {withinRadius.map((listing) => (
                  <ListingCard key={listing.id} listing={listing} />
                ))}
              </div>
            )}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="text-5xl mb-4">🔍</div>
            <h3 className="text-lg font-semibold text-foreground mb-1">No listings found</h3>
            <p className="text-muted-foreground text-sm">Try a different search term or category</p>
            <button
              onClick={() => { setSearch(""); setSelectedCategory(null); }}
              className="mt-4 text-primary text-sm font-medium hover:underline"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
            {filtered.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CategoryEmoji({ icon }: { icon: string }) {
  const iconMap: Record<string, string> = {
    camera: "📷", "musical-notes": "🎵", smile: "😊", "shopping-bag": "👜",
    bike: "🚲", book: "📚", briefcase: "💼", key: "🔑", shirt: "👕",
    star: "⭐", laptop: "💻", "hard-hat": "⛑️", zap: "⚡", heart: "❤️",
    sofa: "🛋️", "gamepad-2": "🎮", leaf: "🌿", tv: "📺", home: "🏠",
    settings: "⚙️", utensils: "🍴", gem: "💎", stethoscope: "🩺", gauge: "🔧",
    music: "🎶", monitor: "🖥️", box: "📦", compass: "🧭", "party-popper": "🎉",
    "paw-print": "🐾", smartphone: "📱", aperture: "📸", users: "👥",
    footprints: "👣", dumbbell: "🏋️", archive: "📦", hammer: "🔨",
    plane: "✈️", car: "🚗",
  };
  return <span>{iconMap[icon] ?? "📦"}</span>;
}
