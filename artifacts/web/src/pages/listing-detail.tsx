import { useEffect, useState } from "react";
import { useLocation, useRoute } from "wouter";
import {
  Star, MapPin, ChevronLeft, ChevronRight, Heart, MessageCircle, ShoppingCart
} from "lucide-react";
import {
  getCategoryDef, formatListingPrice, DURATION_OPTIONS, formatDurationLabel,
  formatTotalLabel
} from "@workspace/shared";
import type { RentalPricingType } from "@workspace/shared";
import { useListings, type ListingImage } from "@/context/ListingsContext";
import { useAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { apiUrl, imageUrl } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { CompleteProfileModal } from "@/components/CompleteProfileModal";
import { isProfileComplete, missingProfileFields } from "@/lib/profileUtils";

interface Review {
  id: string;
  reviewerName: string;
  rating: number;
  reviewText: string | null;
  createdAt: string;
}

export default function ListingDetailPage() {
  const [, params] = useRoute("/listing/:id");
  const [, navigate] = useLocation();
  const { getListingById, toggleSaved, isSaved, addRental, verifiedOwnerIds, loading: ctxLoading, myListingsLoaded } = useListings();
  const { user, profile } = useAuth();

  const contextListing = getListingById(params?.id ?? "");
  const [fetchedListing, setFetchedListing] = useState<ReturnType<typeof getListingById>>(undefined);
  const [fetchLoading, setFetchLoading] = useState(false);
  const [fetchFailed, setFetchFailed] = useState(false);

  // Wait for both listings and myListings to fully load before concluding listing
  // isn't in context — avoids a premature 404 while myListings is still in flight.
  const contextReady = !ctxLoading && myListingsLoaded;

  // If the listing isn't in context after context is ready, fetch it directly from
  // the API (handles direct URL navigation, stale cache, admin viewing pending items).
  useEffect(() => {
    const id = params?.id;
    if (!id || contextListing || !contextReady) return;
    setFetchLoading(true);
    setFetchFailed(false);
    supabase.auth.getSession().then(({ data: { session } }) => {
      const headers: Record<string, string> = {};
      if (session?.access_token) headers["Authorization"] = `Bearer ${session.access_token}`;
      return fetch(apiUrl(`/listings/${id}`), { headers });
    })
      .then((r) => r.ok ? r.json() : Promise.reject(r.status))
      .then((data) => { if (data?.listing) setFetchedListing(data.listing); else setFetchFailed(true); })
      .catch(() => setFetchFailed(true))
      .finally(() => setFetchLoading(false));
  }, [params?.id, contextListing, contextReady]);

  const listing = contextListing ?? fetchedListing;

  const [images, setImages] = useState<ListingImage[]>([]);
  const [currentImg, setCurrentImg] = useState(0);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [duration, setDuration] = useState(1);
  const [booking, setBooking] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [bookingError, setBookingError] = useState("");
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);

  useEffect(() => {
    if (!listing) return;
    if (listing.images?.length) {
      setImages(listing.images);
    } else {
      fetch(apiUrl(`/listings/${listing.id}/images`))
        .then((r) => r.json())
        .then((data) => { if (data?.images && Array.isArray(data.images)) setImages(data.images); })
        .catch(() => {});
    }

    fetch(apiUrl(`/reviews?listingId=${listing.id}`))
      .then((r) => r.json())
      .then((data) => { if (data?.reviews && Array.isArray(data.reviews)) setReviews(data.reviews); })
      .catch(() => {});
  }, [listing]);

  if (fetchLoading || (!contextListing && !contextReady)) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="flex items-center justify-center py-32">
          <div className="text-center text-muted-foreground text-sm">Loading…</div>
        </div>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="flex items-center justify-center py-32">
          <div className="text-center">
            <div className="text-5xl mb-4">😕</div>
            <h2 className="text-lg font-semibold mb-2">
              {fetchFailed ? "Listing not found" : "Listing not found"}
            </h2>
            <button onClick={() => navigate("/")} className="text-primary hover:underline text-sm">
              Back to explore
            </button>
          </div>
        </div>
      </div>
    );
  }

  const cat = getCategoryDef(listing.category);
  const durationOptions = DURATION_OPTIONS[listing.rentalPricingType as RentalPricingType] ?? [1, 2, 3];
  const totalPrice = listing.rentalPrice * duration;
  const saved = isSaved(listing.id);
  const allImages = images.length > 0 ? images : [];

  const handleRent = async () => {
    if (!user) { navigate(`/auth/login?redirect=/listing/${listing.id}`); return; }
    if (!isProfileComplete(profile)) {
      setMissingFields(missingProfileFields(profile));
      setShowProfileModal(true);
      return;
    }
    setBooking("loading");
    setBookingError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const unitDays =
        listing.rentalPricingType === "weekly" ? 7 :
        listing.rentalPricingType === "monthly" ? 30 : 1;
      const days = duration * unitDays;
      const pricePerDay = totalPrice / days;
      const startDate = new Date(Date.now() + 86400000);
      const endDate = new Date(startDate.getTime() + days * 86400000);
      const bookingHeaders: Record<string, string> = { "Content-Type": "application/json" };
      if (session?.access_token) bookingHeaders["Authorization"] = `Bearer ${session.access_token}`;
      const res = await fetch(apiUrl("/bookings"), {
        method: "POST",
        headers: bookingHeaders,
        body: JSON.stringify({
          listingId: listing.id,
          listingTitle: listing.title,
          renterId: user.id,
          ownerId: listing.ownerId,
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
          days,
          pricePerDay,
          totalAmount: totalPrice,
          currency: "USD",
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        if (Array.isArray(errData?.missingFields) && errData.missingFields.length > 0) {
          setMissingFields(errData.missingFields);
          setShowProfileModal(true);
          setBooking("idle");
          return;
        }
        throw new Error(errData?.error ?? "Booking failed");
      }
      const data = await res.json();
      addRental({
        listingId: listing.id,
        listingTitle: listing.title,
        listingColor: listing.imageColor,
        ownerId: listing.ownerId,
        ownerName: listing.ownerName,
        renterId: user.id,
        startDate: Date.now(),
        endDate: Date.now() + duration * 86400000,
        totalPrice,
        status: "active",
        bookingId: data.id,
      });
      setBooking("success");
      setTimeout(() => navigate("/rentals?booked=1"), 1500);
    } catch (e: any) {
      setBooking("error");
      setBookingError(e.message ?? "Booking failed. Please try again.");
    }
  };

  const handleMessage = async () => {
    if (!user) { navigate(`/auth/login?redirect=/listing/${listing.id}`); return; }
    navigate(`/messages?listing=${listing.id}&owner=${listing.ownerId}&ownerName=${encodeURIComponent(listing.ownerName)}`);
  };

  return (
    <div className="min-h-screen bg-background">
      <CompleteProfileModal
        open={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        missing={missingFields}
      />
      <Navbar />
      <div className="max-w-5xl mx-auto px-4 py-6">
        <button onClick={() => navigate("/")} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors">
          <ChevronLeft className="w-4 h-4" />
          Back to listings
        </button>

        <div className="grid md:grid-cols-5 gap-8">
          {/* Left: images + details */}
          <div className="md:col-span-3 space-y-6">
            {/* Image gallery — horizontal scroll-snap (swipeable on touch) */}
            <div className="rounded-2xl overflow-hidden bg-muted" style={{ aspectRatio: "4/3" }}>
              {allImages.length > 0 ? (
                <div className="relative w-full h-full">
                  {/* Scrollable track */}
                  <div
                    className="flex w-full h-full overflow-x-auto snap-x snap-mandatory scrollbar-hide"
                    style={{ scrollBehavior: "smooth" }}
                    onScroll={(e) => {
                      const el = e.currentTarget;
                      const idx = Math.round(el.scrollLeft / el.offsetWidth);
                      setCurrentImg(idx);
                    }}
                    ref={(el) => {
                      if (el && el.scrollLeft !== currentImg * el.offsetWidth) {
                        el.scrollTo({ left: currentImg * el.offsetWidth, behavior: "smooth" });
                      }
                    }}
                  >
                    {allImages.map((img, i) => (
                      <div key={i} className="flex-shrink-0 w-full h-full snap-center snap-always">
                        <img
                          src={imageUrl(img.objectPath)}
                          alt={`${listing.title} — photo ${i + 1}`}
                          className="w-full h-full object-cover"
                          draggable={false}
                        />
                      </div>
                    ))}
                  </div>

                  {/* Prev/Next buttons (visible on hover / desktop) */}
                  {allImages.length > 1 && (
                    <>
                      <button
                        onClick={() => setCurrentImg((i) => Math.max(0, i - 1))}
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-black/50 text-white rounded-full flex items-center justify-center hover:bg-black/70 transition opacity-0 hover:opacity-100 focus:opacity-100"
                        style={{ opacity: currentImg > 0 ? undefined : 0, pointerEvents: currentImg > 0 ? undefined : "none" }}
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => setCurrentImg((i) => Math.min(allImages.length - 1, i + 1))}
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-black/50 text-white rounded-full flex items-center justify-center hover:bg-black/70 transition"
                        style={{ opacity: currentImg < allImages.length - 1 ? 1 : 0, pointerEvents: currentImg < allImages.length - 1 ? undefined : "none" }}
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>

                      {/* Dot indicators */}
                      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 pointer-events-none">
                        {allImages.map((_, i) => (
                          <div
                            key={i}
                            className={`h-1.5 rounded-full transition-all duration-200 ${i === currentImg ? "bg-white w-4" : "bg-white/60 w-1.5"}`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center text-7xl"
                  style={{ backgroundColor: listing.imageColor + "22" }}
                >
                  <span>📦</span>
                </div>
              )}
            </div>

            {/* Title + meta */}
            <div>
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <span
                    className="inline-block text-xs font-medium px-2 py-0.5 rounded-full mb-2"
                    style={{ backgroundColor: cat.color + "20", color: cat.color }}
                  >
                    {cat.label}
                  </span>
                  <h1 className="text-2xl font-bold text-foreground leading-tight">{listing.title}</h1>
                </div>
                <button
                  onClick={() => toggleSaved(listing.id)}
                  className={`flex-shrink-0 w-10 h-10 rounded-full border flex items-center justify-center transition-all ${
                    saved ? "bg-red-50 border-red-200" : "bg-card border-border hover:border-primary/50"
                  }`}
                >
                  <Heart className={`w-5 h-5 ${saved ? "fill-red-500 text-red-500" : "text-muted-foreground"}`} />
                </button>
              </div>

              <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <MapPin className="w-4 h-4" />
                  {listing.location}
                </div>
                {listing.rating > 0 && (
                  <div className="flex items-center gap-1">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    <span className="font-medium text-foreground">{listing.rating.toFixed(1)}</span>
                    <span>({listing.reviewCount} reviews)</span>
                  </div>
                )}
              </div>
            </div>

            {/* Owner */}
            <div className="bg-card border border-card-border rounded-xl p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold">
                {listing.ownerName.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
              </div>
              <div>
                <p className="text-sm font-medium text-foreground flex items-center gap-1">
                  {listing.ownerName}
                  {verifiedOwnerIds.has(listing.ownerId) && <VerifiedBadge />}
                </p>
                <p className="text-xs text-muted-foreground">Item owner</p>
              </div>
              {user?.id !== listing.ownerId && (
                <button onClick={handleMessage} className="ml-auto flex items-center gap-1.5 text-sm text-primary font-medium hover:underline">
                  <MessageCircle className="w-4 h-4" />
                  Message
                </button>
              )}
            </div>

            {/* Description */}
            <div>
              <h2 className="text-base font-semibold mb-2">About this item</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">{listing.description}</p>
            </div>

            {/* Reviews */}
            {reviews.length > 0 && (
              <div>
                <h2 className="text-base font-semibold mb-3">Reviews ({reviews.length})</h2>
                <div className="space-y-3">
                  {reviews.map((r) => (
                    <div key={r.id} className="bg-card border border-card-border rounded-xl p-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium">{r.reviewerName}</span>
                        <div className="flex items-center gap-0.5">
                          {[1,2,3,4,5].map((s) => (
                            <Star key={s} className={`w-3.5 h-3.5 ${s <= r.rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`} />
                          ))}
                        </div>
                      </div>
                      {r.reviewText && <p className="text-sm text-muted-foreground">{r.reviewText}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: booking panel */}
          <div className="md:col-span-2">
            <div className="sticky top-24 bg-card border border-card-border rounded-2xl p-6 shadow-sm space-y-5">
              <div>
                <span className="text-2xl font-bold text-foreground">
                  {formatListingPrice(listing.rentalPrice, listing.rentalPricingType as RentalPricingType)}
                </span>
              </div>

              {/* Duration picker */}
              <div>
                <p className="text-sm font-medium text-foreground mb-2">Duration</p>
                <div className="grid grid-cols-3 gap-2">
                  {durationOptions.map((opt) => (
                    <button
                      key={opt}
                      onClick={() => setDuration(opt)}
                      className={`text-sm py-2 px-3 rounded-lg border font-medium transition-all ${
                        duration === opt
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background border-border hover:border-primary/50"
                      }`}
                    >
                      {formatDurationLabel(opt, listing.rentalPricingType as RentalPricingType)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Total */}
              <div className="bg-muted rounded-lg px-4 py-3 flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                  {formatTotalLabel(duration, listing.rentalPricingType as RentalPricingType)}
                </span>
                <span className="text-lg font-bold text-foreground">${totalPrice}</span>
              </div>

              {booking === "success" ? (
                <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl p-4 text-center text-sm font-medium">
                  ✅ Booked! Redirecting to your rentals…
                </div>
              ) : (
                <>
                  <Button
                    className="w-full gap-2"
                    onClick={handleRent}
                    disabled={booking === "loading" || listing.status !== "available" || user?.id === listing.ownerId}
                  >
                    {booking === "loading" ? (
                      <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    ) : (
                      <ShoppingCart className="w-4 h-4" />
                    )}
                    {listing.status !== "available" ? "Not Available" : "Rent Now"}
                  </Button>
                  {user?.id === listing.ownerId && (
                    <p className="text-xs text-muted-foreground text-center">This is your listing</p>
                  )}
                  {booking === "error" && (
                    <p className="text-xs text-destructive text-center">{bookingError}</p>
                  )}
                </>
              )}

              {!user && (
                <p className="text-xs text-muted-foreground text-center">
                  <button onClick={() => navigate("/auth/login")} className="text-primary hover:underline">Sign in</button> to rent this item
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
