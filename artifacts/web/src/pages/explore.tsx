import { useMemo, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { Plus } from "lucide-react";
import { EXPLORE_CATEGORIES, getCategoryDef } from "@workspace/shared";
import { useListings } from "@/context/ListingsContext";
import { Navbar } from "@/components/Navbar";
import { ListingCard } from "@/components/ListingCard";
import { Button } from "@/components/ui/button";
import { ProfileCompletionBanner } from "@/components/ProfileCompletionBanner";
import { HowItWorks } from "@/components/HowItWorks";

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
          <Link href="/add-listing">
            <Button className="gap-2 hidden sm:flex">
              <Plus className="w-4 h-4" />
              List an Item
            </Button>
          </Link>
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
          {EXPLORE_CATEGORIES.map((cat) => (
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

        {/* Grid */}
        {filtered.length === 0 ? (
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

        <HowItWorks />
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
