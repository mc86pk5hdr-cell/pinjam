import { Link } from "wouter";
import { Heart } from "lucide-react";
import { useListings } from "@/context/ListingsContext";
import { Navbar } from "@/components/Navbar";
import { ListingCard } from "@/components/ListingCard";
import { Button } from "@/components/ui/button";

export default function SavedPage() {
  const { getSavedListings } = useListings();
  const saved = getSavedListings();

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Saved Items</h1>
          <p className="text-sm text-muted-foreground mt-1">{saved.length} saved</p>
        </div>

        {saved.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-4">
              <Heart className="w-10 h-10 text-primary" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-1">No saved items yet</h3>
            <p className="text-sm text-muted-foreground mb-6">
              Tap the heart on any listing to save it for later
            </p>
            <Link href="/">
              <Button>Browse listings</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
            {saved.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
