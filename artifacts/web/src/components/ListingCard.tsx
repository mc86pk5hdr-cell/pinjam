import { Link } from "wouter";
import { Star, MapPin } from "lucide-react";
import { getCategoryDef, formatListingPrice } from "@workspace/shared";
import type { Listing } from "@/context/ListingsContext";
import { useListings } from "@/context/ListingsContext";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { imageUrl } from "@/lib/api";
import { itemStatusBadge, itemStatusLabel } from "@/lib/itemStatus";

interface ListingCardProps {
  listing: Listing;
}

export function ListingCard({ listing }: ListingCardProps) {
  const { verifiedOwnerIds } = useListings();
  const cat = getCategoryDef(listing.category);
  const coverImage = listing.images?.find((img) => img.isCover) ?? listing.images?.[0];
  const ownerVerified = verifiedOwnerIds.has(listing.ownerId);

  return (
    <Link href={`/listing/${listing.id}`}>
      <div className="group bg-card border border-card-border rounded-xl overflow-hidden shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer hover:-translate-y-0.5">
        {/* Image area */}
        <div className="relative h-44 overflow-hidden" style={{ backgroundColor: listing.imageColor + "22" }}>
          {coverImage ? (
            <img
              src={imageUrl(coverImage.objectPath)}
              alt={listing.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              onError={(e) => {
                const el = e.currentTarget;
                el.style.display = "none";
                el.nextElementSibling?.removeAttribute("style");
              }}
            />
          ) : null}
          {/* Category icon fallback */}
          <div
            className={`absolute inset-0 flex items-center justify-center ${coverImage ? "hidden" : ""}`}
            style={{ display: coverImage ? "none" : undefined }}
          >
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl"
              style={{ backgroundColor: cat.color + "22" }}
            >
              <span style={{ color: cat.color }}>
                <CategoryIcon icon={cat.icon} />
              </span>
            </div>
          </div>
          {/* Status badge */}
          {listing.status !== "available" && (
            <div className={`absolute top-2 left-2 text-xs font-medium px-2 py-0.5 rounded-full ${itemStatusBadge(listing.status)}`}>
              {itemStatusLabel(listing.status)}
            </div>
          )}
        </div>

        {/* Info */}
        <div className="p-3">
          <p className="text-xs font-medium mb-1" style={{ color: cat.color }}>
            {cat.label}
          </p>
          <h3 className="text-sm font-semibold text-foreground leading-tight line-clamp-2 mb-1.5 group-hover:text-primary transition-colors">
            {listing.title}
          </h3>
          <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2">
            <MapPin className="w-3 h-3 flex-shrink-0" />
            <span className="truncate">{listing.location}</span>
            {ownerVerified && <VerifiedBadge className="ml-auto flex-shrink-0" />}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-foreground">
              {formatListingPrice(listing.rentalPrice, listing.rentalPricingType)}
            </span>
            {listing.rating > 0 && (
              <div className="flex items-center gap-0.5 text-xs text-muted-foreground">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                <span className="font-medium">{listing.rating.toFixed(1)}</span>
                {listing.reviewCount > 0 && <span>({listing.reviewCount})</span>}
              </div>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

function CategoryIcon({ icon }: { icon: string }) {
  const iconMap: Record<string, string> = {
    camera: "📷", "musical-notes": "🎵", smile: "😊", "shopping-bag": "👜",
    bike: "🚲", book: "📚", briefcase: "💼", key: "🔑", shirt: "👕",
    star: "⭐", laptop: "💻", "hard-hat": "⛑️", zap: "⚡", heart: "❤️",
    sofa: "🛋️", "gamepad-2": "🎮", leaf: "🌿", tv: "📺", home: "🏠",
    settings: "⚙️", utensils: "🍴", gem: "💎", stethoscope: "🩺", gauge: "🔧",
    music: "🎶", monitor: "🖥️", box: "📦", compass: "🧭", "party-popper": "🎉",
    "paw-print": "🐾", smartphone: "📱", aperture: "📸", users: "👥",
    footprints: "👣", dumbbell: "🏋️", archive: "📦", hammer: "🔨",
    "plane": "✈️", car: "🚗",
  };
  return <span>{iconMap[icon] ?? "📦"}</span>;
}
