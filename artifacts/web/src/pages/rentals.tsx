import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Package } from "lucide-react";
import { useListings } from "@/context/ListingsContext";
import { useAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { apiUrl } from "@/lib/api";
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
  status: "pending_payment" | "confirmed" | "expired" | "cancelled";
  createdAt: string;
}

const STATUS_COLORS: Record<string, string> = {
  pending_payment: "bg-yellow-100 text-yellow-700",
  confirmed: "bg-green-100 text-green-700",
  expired: "bg-gray-100 text-gray-500",
  cancelled: "bg-red-100 text-red-700",
  active: "bg-green-100 text-green-700",
  completed: "bg-gray-100 text-gray-600",
};

const STATUS_LABELS: Record<string, string> = {
  pending_payment: "Pending",
  confirmed: "Confirmed",
  expired: "Expired",
  cancelled: "Cancelled",
  active: "Active",
  completed: "Completed",
};

export default function RentalsPage() {
  const { user } = useAuth();
  const { myRentals, getListingById } = useListings();
  const [apiBookings, setApiBookings] = useState<ApiBooking[]>([]);
  const [loadingApi, setLoadingApi] = useState(false);
  const [showBookedBanner, setShowBookedBanner] = useState(() =>
    new URLSearchParams(window.location.search).get("booked") === "1"
  );

  useEffect(() => {
    if (!user) return;
    setLoadingApi(true);
    supabase.auth.getSession().then(({ data: { session } }) => {
      const headers: Record<string, string> = {};
      if (session?.access_token) {
        headers["Authorization"] = `Bearer ${session.access_token}`;
      }
      return fetch(apiUrl(`/bookings?renterId=${user.id}`), { headers });
    })
      .then((r) => r.json())
      .then((data) => {
        if (data?.bookings && Array.isArray(data.bookings)) {
          setApiBookings(data.bookings);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingApi(false));
  }, [user]);

  const useApiData = user !== null;
  const displayBookings = useApiData ? apiBookings : [];
  const displayRentals = useApiData ? [] : myRentals;

  const activeBookings = displayBookings.filter((b) => b.status === "confirmed" || b.status === "pending_payment");
  const pastBookings = displayBookings.filter((b) => b.status === "expired" || b.status === "cancelled");
  const activeRentals = displayRentals.filter((r) => r.status === "active");
  const pastRentals = displayRentals.filter((r) => r.status !== "active");

  const totalCount = displayBookings.length + displayRentals.length;
  const isEmpty = totalCount === 0 && !loadingApi;

  const ApiBookingCard = ({ booking }: { booking: ApiBooking }) => (
    <div className="bg-card border border-card-border rounded-xl p-4 flex gap-4">
      <div className="w-14 h-14 rounded-xl flex-shrink-0 flex items-center justify-center text-2xl bg-primary/10">
        📦
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground line-clamp-1">{booking.listingTitle}</h3>
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${STATUS_COLORS[booking.status] ?? "bg-muted text-muted-foreground"}`}>
            {STATUS_LABELS[booking.status] ?? booking.status}
          </span>
        </div>
        <div className="flex items-center gap-4 mt-1.5 text-xs text-muted-foreground">
          <span>
            {new Date(booking.startDate).toLocaleDateString()} – {new Date(booking.endDate).toLocaleDateString()}
          </span>
          <span className="font-medium text-foreground">${parseFloat(booking.totalAmount).toFixed(2)}</span>
        </div>
        <div className="flex items-center gap-3 mt-2">
          <Link href={`/listing/${booking.listingId}`}>
            <button className="text-xs text-primary hover:underline">View listing →</button>
          </Link>
        </div>
      </div>
    </div>
  );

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
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${STATUS_COLORS[rental.status] ?? "bg-muted text-muted-foreground"}`}>
              {STATUS_LABELS[rental.status] ?? rental.status}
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
      <div className="max-w-3xl mx-auto px-4 py-6">
        {showBookedBanner && (
          <div className="mb-4 bg-green-50 border border-green-200 text-green-700 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-sm font-medium">✅ Booking confirmed! Your rental is pending payment.</span>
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
            {activeBookings.length > 0 && (
              <section>
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Active</h2>
                <div className="space-y-3">
                  {activeBookings.map((b) => <ApiBookingCard key={b.id} booking={b} />)}
                </div>
              </section>
            )}
            {activeRentals.length > 0 && (
              <section>
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Active</h2>
                <div className="space-y-3">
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
