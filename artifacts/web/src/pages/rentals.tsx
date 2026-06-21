import { useCallback, useEffect, useState } from "react";
import { Link } from "wouter";
import { Package, CheckCircle2, X, MapPin, Tag, CalendarDays, Clock, ShieldCheck } from "lucide-react";
import { getCategoryDef } from "@workspace/shared";
import { useListings } from "@/context/ListingsContext";
import { useAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Countdown } from "@/components/Countdown";
import { itemStatusBadge, itemStatusLabel } from "@/lib/itemStatus";
import { apiUrl, imageUrl } from "@/lib/api";
import { supabase } from "@/lib/supabase";

interface ApiBooking {
  id: string;
  listingId: string;
  listingTitle: string;
  renterId: string;
  ownerId: string;
  startDate: string;
  endDate: string;
  days: number;
  pricePerDay: string;
  totalAmount: string;
  currency: string;
  status:
    | "pending_payment"
    | "confirmed"
    | "returned"
    | "closed"
    | "expired"
    | "cancelled";
  itemStatus: string | null;
  lateFee: number;
  replacementValue: number | null;
  createdAt: string;
}

const BOOKING_STATUS_COLORS: Record<string, string> = {
  pending_payment: "bg-yellow-100 text-yellow-700",
  expired: "bg-gray-100 text-gray-500",
  cancelled: "bg-red-100 text-red-700",
  closed: "bg-gray-100 text-gray-600",
  active: "bg-green-100 text-green-700",
  completed: "bg-gray-100 text-gray-600",
};

const BOOKING_STATUS_LABELS: Record<string, string> = {
  pending_payment: "Pending Payment",
  expired: "Expired",
  cancelled: "Cancelled",
  closed: "Completed",
  active: "Active",
  completed: "Completed",
};

async function authHeaders(): Promise<Record<string, string>> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const headers: Record<string, string> = {};
  if (session?.access_token) {
    headers["Authorization"] = `Bearer ${session.access_token}`;
  }
  return headers;
}

export default function RentalsPage() {
  const { user } = useAuth();
  const { myRentals, getListingById } = useListings();
  const [apiBookings, setApiBookings] = useState<ApiBooking[]>([]);
  const [loadingApi, setLoadingApi] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [paymentSuccess, setPaymentSuccess] = useState<ApiBooking | null>(null);
  const [showBookedBanner, setShowBookedBanner] = useState(() =>
    new URLSearchParams(window.location.search).get("booked") === "1"
  );

  const fetchBookings = useCallback(async () => {
    if (!user) return;
    const headers = await authHeaders();
    const r = await fetch(apiUrl(`/bookings?renterId=${user.id}`), { headers });
    const data = await r.json();
    if (data?.bookings && Array.isArray(data.bookings)) {
      setApiBookings(data.bookings);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setLoadingApi(true);
    fetchBookings()
      .catch(() => {})
      .finally(() => setLoadingApi(false));
  }, [user, fetchBookings]);

  const handlePay = async (booking: ApiBooking) => {
    setActionError(null);
    setActionId(booking.id);
    try {
      const headers = await authHeaders();
      const r = await fetch(apiUrl("/payments/pay"), {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: booking.id }),
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.error ?? "Payment failed");
      }
      setPaymentSuccess(booking);
      await fetchBookings();
    } catch (e: any) {
      setActionError(e.message ?? "Payment failed");
    } finally {
      setActionId(null);
    }
  };

  const handleReturn = async (booking: ApiBooking) => {
    setActionError(null);
    setActionId(booking.id);
    try {
      const headers = await authHeaders();
      const r = await fetch(apiUrl(`/bookings/${booking.id}/return`), {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.error ?? "Could not mark as returned");
      }
      await fetchBookings();
    } catch (e: any) {
      setActionError(e.message ?? "Could not mark as returned");
    } finally {
      setActionId(null);
    }
  };

  const useApiData = user !== null;
  const displayBookings = useApiData ? apiBookings : [];
  const displayRentals = useApiData ? [] : myRentals;

  const activeBookings = displayBookings.filter((b) =>
    ["pending_payment", "confirmed", "returned"].includes(b.status)
  );
  const pastBookings = displayBookings.filter((b) =>
    ["expired", "cancelled", "closed"].includes(b.status)
  );
  const activeRentals = displayRentals.filter((r) => r.status === "active");
  const pastRentals = displayRentals.filter((r) => r.status !== "active");

  const totalCount = displayBookings.length + displayRentals.length;
  const isEmpty = totalCount === 0 && !loadingApi;

  const ApiBookingCard = ({ booking }: { booking: ApiBooking }) => {
    const dueDate = new Date(booking.endDate).getTime();
    const isActiveRental =
      booking.status === "confirmed" && booking.itemStatus != null;
    const badgeClass =
      booking.itemStatus != null
        ? itemStatusBadge(booking.itemStatus)
        : BOOKING_STATUS_COLORS[booking.status] ?? "bg-muted text-muted-foreground";
    const badgeLabel =
      booking.itemStatus != null
        ? itemStatusLabel(booking.itemStatus)
        : BOOKING_STATUS_LABELS[booking.status] ?? booking.status;

    // Look up the full listing so we can show real item details.
    const listing = getListingById(booking.listingId);
    const cat = listing ? getCategoryDef(listing.category) : null;
    const coverImage =
      listing?.images?.find((img) => img.isCover) ?? listing?.images?.[0];
    const total = parseFloat(booking.totalAmount);
    const grandTotal = total + (booking.lateFee ?? 0);

    return (
      <div className="bg-card border border-card-border rounded-xl overflow-hidden">
        <div className="flex gap-4 p-4">
          {/* Item image */}
          <div
            className="w-20 h-20 rounded-xl flex-shrink-0 overflow-hidden flex items-center justify-center"
            style={{
              backgroundColor: (listing?.imageColor ?? "#6366F1") + "22",
            }}
          >
            {coverImage ? (
              <img
                src={imageUrl(coverImage.objectPath)}
                alt={booking.listingTitle}
                className="w-full h-full object-cover"
                onError={(e) => {
                  const el = e.currentTarget;
                  el.style.display = "none";
                  el.nextElementSibling?.removeAttribute("style");
                }}
              />
            ) : null}
            <span
              style={{ display: coverImage ? "none" : undefined, color: cat?.color }}
            >
              <Package className="w-7 h-7" />
            </span>
          </div>

          {/* Item info + status */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <Link href={`/listing/${booking.listingId}`}>
                <h3 className="text-sm font-semibold text-foreground line-clamp-1 hover:text-primary cursor-pointer">
                  {booking.listingTitle}
                </h3>
              </Link>
              <span
                className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${badgeClass}`}
              >
                {badgeLabel}
              </span>
            </div>

            {/* Item meta: category + location */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-xs text-muted-foreground">
              {cat && (
                <span className="inline-flex items-center gap-1">
                  <Tag className="w-3 h-3" style={{ color: cat.color }} />
                  {cat.label}
                </span>
              )}
              {listing?.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {listing.location}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Rental details */}
        <div className="px-4 pb-4 -mt-1 space-y-2">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-muted/40 rounded-lg px-3 py-2">
              <span className="flex items-center gap-1 text-muted-foreground">
                <CalendarDays className="w-3 h-3" /> Rental period
              </span>
              <span className="block mt-0.5 font-medium text-foreground">
                {new Date(booking.startDate).toLocaleDateString()} –{" "}
                {new Date(booking.endDate).toLocaleDateString()}
              </span>
            </div>
            <div className="bg-muted/40 rounded-lg px-3 py-2">
              <span className="flex items-center gap-1 text-muted-foreground">
                <Clock className="w-3 h-3" /> Duration
              </span>
              <span className="block mt-0.5 font-medium text-foreground">
                {booking.days} day{booking.days !== 1 ? "s" : ""}
              </span>
            </div>
          </div>

          {/* Cost breakdown */}
          <div className="text-xs space-y-1 border-t border-card-border pt-2">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Rental total</span>
              <span className="text-foreground">${total.toFixed(2)}</span>
            </div>
            {booking.lateFee > 0 && (
              <div className="flex justify-between">
                <span className="text-red-600 dark:text-red-400">Late fee</span>
                <span className="text-red-600 dark:text-red-400">
                  +${booking.lateFee.toFixed(2)}
                </span>
              </div>
            )}
            {booking.lateFee > 0 && (
              <div className="flex justify-between font-semibold">
                <span className="text-foreground">Total due</span>
                <span className="text-foreground">${grandTotal.toFixed(2)}</span>
              </div>
            )}
            {booking.replacementValue != null && (
              <div className="flex items-center gap-1 text-muted-foreground pt-0.5">
                <ShieldCheck className="w-3 h-3" />
                Late fees capped at item value (${booking.replacementValue.toFixed(2)})
              </div>
            )}
          </div>

          {/* Live countdown for active rentals */}
          {isActiveRental && (
            <Countdown
              dueDate={dueDate}
              totalAmount={total}
              replacementValue={booking.replacementValue}
            />
          )}

          {booking.status === "returned" && (
            <p className="text-xs text-purple-600 dark:text-purple-400">
              Returned — awaiting lister verification…
            </p>
          )}

          {/* Actions */}
          <div className="flex items-center gap-3 pt-1 flex-wrap">
            <Link href={`/listing/${booking.listingId}`}>
              <button className="text-xs text-primary hover:underline">
                View listing →
              </button>
            </Link>

            {booking.status === "pending_payment" && (
              <Button
                size="sm"
                className="h-7 text-xs"
                disabled={actionId === booking.id}
                onClick={() => handlePay(booking)}
              >
                {actionId === booking.id ? "Processing…" : "Make Payment"}
              </Button>
            )}

            {booking.status === "confirmed" && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                disabled={actionId === booking.id}
                onClick={() => handleReturn(booking)}
              >
                {actionId === booking.id ? "…" : "Mark as returned"}
              </Button>
            )}
          </div>

          {actionError && actionId === null && (
            <p className="text-xs text-destructive">{actionError}</p>
          )}
        </div>
      </div>
    );
  };

  const LocalRentalCard = ({ rental }: { rental: (typeof myRentals)[number] }) => {
    const listing = getListingById(rental.listingId);
    return (
      <div className="bg-card border border-card-border rounded-xl p-4 flex gap-4">
        <div
          className="w-14 h-14 rounded-xl flex-shrink-0 flex items-center justify-center text-2xl"
          style={{ backgroundColor: rental.listingColor + "22" }}
        >
          📦
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground line-clamp-1">{rental.listingTitle}</h3>
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${BOOKING_STATUS_COLORS[rental.status] ?? "bg-muted text-muted-foreground"}`}>
              {BOOKING_STATUS_LABELS[rental.status] ?? rental.status}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">From {rental.ownerName}</p>
          <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
            <span>{new Date(rental.startDate).toLocaleDateString()} – {new Date(rental.endDate).toLocaleDateString()}</span>
            <span className="font-medium text-foreground">${rental.totalPrice}</span>
          </div>
          {listing && (
            <Link href={`/listing/${listing.id}`}>
              <button className="mt-2 text-xs text-primary hover:underline">View listing →</button>
            </Link>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Payment success overlay */}
      {paymentSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-card border border-card-border rounded-2xl p-8 max-w-sm w-full text-center relative">
            <button
              onClick={() => setPaymentSuccess(null)}
              className="absolute top-3 right-3 text-muted-foreground hover:text-foreground"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-500/15 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-9 h-9 text-green-600 dark:text-green-400" />
            </div>
            <h2 className="text-xl font-bold text-foreground mb-1">Payment successful!</h2>
            <p className="text-sm text-muted-foreground mb-1">
              {paymentSuccess.listingTitle}
            </p>
            <p className="text-sm text-muted-foreground mb-5">
              ${parseFloat(paymentSuccess.totalAmount).toFixed(2)} paid. Your item is now reserved.
            </p>
            <Button className="w-full" onClick={() => setPaymentSuccess(null)}>
              Done
            </Button>
          </div>
        </div>
      )}

      <div className="max-w-3xl mx-auto px-4 py-6">
        {showBookedBanner && (
          <div className="mb-4 bg-green-50 border border-green-200 text-green-700 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-sm font-medium">✅ Booking created! Make payment to confirm your rental.</span>
            <button onClick={() => setShowBookedBanner(false)} className="text-green-600 hover:text-green-800 text-xs font-medium flex-shrink-0">Dismiss</button>
          </div>
        )}

        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">My Rentals</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {loadingApi ? "Loading…" : `${totalCount} rental${totalCount !== 1 ? "s" : ""}`}
          </p>
        </div>

        {loadingApi && (
          <div className="flex justify-center py-20">
            <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        )}

        {isEmpty && (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-4">
              <Package className="w-10 h-10 text-primary" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-1">No rentals yet</h3>
            <p className="text-sm text-muted-foreground mb-6">
              Browse listings and rent something to get started
            </p>
            <Link href="/">
              <Button>Browse listings</Button>
            </Link>
          </div>
        )}

        {!loadingApi && totalCount > 0 && (
          <div className="space-y-6">
            {(activeBookings.length > 0 || activeRentals.length > 0) && (
              <section>
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Active</h2>
                <div className="space-y-3">
                  {activeBookings.map((b) => <ApiBookingCard key={b.id} booking={b} />)}
                  {activeRentals.map((r) => <LocalRentalCard key={r.id} rental={r} />)}
                </div>
              </section>
            )}
            {(pastBookings.length > 0 || pastRentals.length > 0) && (
              <section>
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Past</h2>
                <div className="space-y-3">
                  {pastBookings.map((b) => <ApiBookingCard key={b.id} booking={b} />)}
                  {pastRentals.map((r) => <LocalRentalCard key={r.id} rental={r} />)}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
