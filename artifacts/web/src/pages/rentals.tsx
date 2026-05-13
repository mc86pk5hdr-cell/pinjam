import { Link } from "wouter";
import { Package } from "lucide-react";
import { useListings } from "@/context/ListingsContext";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-100 text-green-700",
  completed: "bg-gray-100 text-gray-600",
  cancelled: "bg-red-100 text-red-700",
};

export default function RentalsPage() {
  const { myRentals, getListingById } = useListings();

  const active = myRentals.filter((r) => r.status === "active");
  const past = myRentals.filter((r) => r.status !== "active");

  const RentalCard = ({ rental }: { rental: (typeof myRentals)[number] }) => {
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
              {rental.status}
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
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">My Rentals</h1>
          <p className="text-sm text-muted-foreground mt-1">{myRentals.length} rental{myRentals.length !== 1 ? "s" : ""}</p>
        </div>

        {myRentals.length === 0 ? (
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
        ) : (
          <div className="space-y-6">
            {active.length > 0 && (
              <section>
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Active</h2>
                <div className="space-y-3">
                  {active.map((r) => <RentalCard key={r.id} rental={r} />)}
                </div>
              </section>
            )}
            {past.length > 0 && (
              <section>
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Past</h2>
                <div className="space-y-3">
                  {past.map((r) => <RentalCard key={r.id} rental={r} />)}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
