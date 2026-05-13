import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { RentalPricingType } from "@workspace/shared";
import { normalizeCategorySlug } from "@workspace/shared";
import { apiUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export interface ListingImage {
  localUri?: string;
  objectPath: string;
  isCover: boolean;
  sortOrder: number;
}

export interface Listing {
  id: string;
  title: string;
  description: string;
  category: string;
  subcategory?: string;
  rentalPricingType: RentalPricingType;
  rentalPrice: number;
  location: string;
  imageColor: string;
  images?: ListingImage[];
  ownerId: string;
  ownerName: string;
  status: "available" | "rented" | "pending";
  createdAt: number;
  rating: number;
  reviewCount: number;
}

export interface Rental {
  id: string;
  bookingId?: string;
  listingId: string;
  listingTitle: string;
  listingColor: string;
  ownerId: string;
  ownerName: string;
  renterId: string;
  startDate: number;
  endDate: number;
  totalPrice: number;
  status: "active" | "completed" | "cancelled";
  createdAt: number;
}

const CURRENT_USER_ID = "user_me";

const SEED_LISTINGS: Listing[] = [
  {
    id: "l1",
    title: "Sony A7III Camera Kit",
    description: "Professional mirrorless camera with 28-70mm lens, 2 batteries, and charger. Perfect for events, travel, and portrait photography.",
    category: "cameras-drones",
    rentalPricingType: "daily",
    rentalPrice: 85,
    location: "San Francisco, CA",
    imageColor: "#6366F1",
    ownerId: "user_2",
    ownerName: "Maria Chen",
    status: "available",
    createdAt: Date.now() - 86400000 * 30,
    rating: 4.9,
    reviewCount: 28,
  },
  {
    id: "l2",
    title: "DeWalt Power Tool Set",
    description: "Complete 20V MAX cordless combo kit: drill, circular saw, reciprocating saw, jig saw, and oscillating tool. All batteries included.",
    category: "tools-equipment",
    rentalPricingType: "daily",
    rentalPrice: 45,
    location: "Oakland, CA",
    imageColor: "#F59E0B",
    ownerId: "user_3",
    ownerName: "James Park",
    status: "available",
    createdAt: Date.now() - 86400000 * 15,
    rating: 4.7,
    reviewCount: 14,
  },
  {
    id: "l3",
    title: "4-Person Camping Tent",
    description: "REI Passage 4 tent, perfect for car camping or backpacking. Includes rainfly and footprint. Easy 20-min setup.",
    category: "outdoor-camping",
    rentalPricingType: "weekly",
    rentalPrice: 120,
    location: "Berkeley, CA",
    imageColor: "#10B981",
    ownerId: "user_4",
    ownerName: "Sam Rivera",
    status: "available",
    createdAt: Date.now() - 86400000 * 5,
    rating: 4.8,
    reviewCount: 42,
  },
  {
    id: "l4",
    title: "Tesla Model 3 (Long Range)",
    description: "2022 Tesla Model 3 Long Range. 358-mile range, autopilot, premium audio. Perfect for road trips and weekend getaways.",
    category: "vehicles",
    rentalPricingType: "daily",
    rentalPrice: 120,
    location: "San Jose, CA",
    imageColor: "#3B82F6",
    ownerId: "user_5",
    ownerName: "Jordan Lee",
    status: "available",
    createdAt: Date.now() - 86400000 * 60,
    rating: 5.0,
    reviewCount: 37,
  },
  {
    id: "l5",
    title: "Mountain Bike (Trek Marlin 7)",
    description: "2023 Trek Marlin 7 hardtail mountain bike, size M/L. 29\" wheels, hydraulic disc brakes. Helmet included.",
    category: "bicycles",
    rentalPricingType: "daily",
    rentalPrice: 35,
    location: "Marin, CA",
    imageColor: "#EF4444",
    ownerId: "user_6",
    ownerName: "Taylor Kim",
    status: "available",
    createdAt: Date.now() - 86400000 * 10,
    rating: 4.6,
    reviewCount: 19,
  },
  {
    id: "l6",
    title: "DJI Mini 3 Pro Drone",
    description: "4K/60fps drone with obstacle avoidance, 34-min flight time. Includes 2 batteries, ND filter set, and carry case.",
    category: "cameras-drones",
    rentalPricingType: "daily",
    rentalPrice: 60,
    location: "Palo Alto, CA",
    imageColor: "#8B5CF6",
    ownerId: "user_7",
    ownerName: "Casey Wang",
    status: "available",
    createdAt: Date.now() - 86400000 * 8,
    rating: 4.8,
    reviewCount: 11,
  },
  {
    id: "l7",
    title: "Stand Up Paddleboard",
    description: "10'6\" all-around inflatable SUP. Includes pump, paddle, leash, and carry bag. Great for beginners and experts alike.",
    category: "outdoor-camping",
    rentalPricingType: "daily",
    rentalPrice: 50,
    location: "Santa Cruz, CA",
    imageColor: "#0EA5E9",
    ownerId: "user_8",
    ownerName: "Morgan Davis",
    status: "available",
    createdAt: Date.now() - 86400000 * 20,
    rating: 4.7,
    reviewCount: 23,
  },
  {
    id: "l8",
    title: "Nikon 70-200mm f/2.8 Lens",
    description: "Professional telephoto zoom lens. Ideal for sports, wildlife, and portraits. Works with Nikon F-mount cameras.",
    category: "photography-equipment",
    rentalPricingType: "weekly",
    rentalPrice: 200,
    location: "San Francisco, CA",
    imageColor: "#6366F1",
    ownerId: CURRENT_USER_ID,
    ownerName: "Alex Johnson",
    status: "available",
    createdAt: Date.now() - 86400000 * 45,
    rating: 4.9,
    reviewCount: 8,
  },
  {
    id: "l9",
    title: "Pressure Washer (3000 PSI)",
    description: "Electric pressure washer. Perfect for decks, driveways, fences, and cars. Includes multiple spray nozzles.",
    category: "tools-equipment",
    rentalPricingType: "daily",
    rentalPrice: 40,
    location: "Oakland, CA",
    imageColor: "#F59E0B",
    ownerId: CURRENT_USER_ID,
    ownerName: "Alex Johnson",
    status: "available",
    createdAt: Date.now() - 86400000 * 25,
    rating: 4.5,
    reviewCount: 15,
  },
];

interface ListingsContextType {
  listings: Listing[];
  myListings: Listing[];
  myRentals: Rental[];
  savedIds: string[];
  addListing: (listing: Omit<Listing, "id" | "ownerId" | "ownerName" | "createdAt" | "rating" | "reviewCount">) => string;
  updateListing: (id: string, updates: Partial<Pick<Listing, "title" | "description" | "category" | "rentalPricingType" | "rentalPrice" | "location" | "status">>) => void;
  deleteListing: (id: string) => Promise<void>;
  addRental: (rental: Omit<Rental, "id" | "createdAt">) => void;
  toggleSaved: (id: string) => void;
  isSaved: (id: string) => boolean;
  getSavedListings: () => Listing[];
  getListingById: (id: string) => Listing | undefined;
}

const ListingsContext = createContext<ListingsContextType | undefined>(undefined);

const STORAGE_KEY_LISTINGS = "pinjam_web_listings";
const STORAGE_KEY_RENTALS = "pinjam_web_rentals";
const STORAGE_KEY_SAVED = "pinjam_web_saved";

export function ListingsProvider({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();
  const currentUserId = user?.id ?? CURRENT_USER_ID;

  const [listings, setListings] = useState<Listing[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_LISTINGS);
      if (stored) {
        const parsed: Listing[] = JSON.parse(stored);
        return parsed.map((l) => ({ ...l, category: normalizeCategorySlug(l.category) }));
      }
    } catch {}
    return SEED_LISTINGS;
  });

  const [myRentals, setMyRentals] = useState<Rental[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_RENTALS);
      if (stored) return JSON.parse(stored);
    } catch {}
    return [];
  });

  const savedKey = `${STORAGE_KEY_SAVED}_${currentUserId}`;
  const savedKeyRef = useRef(savedKey);
  savedKeyRef.current = savedKey;

  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(`${STORAGE_KEY_SAVED}_${user?.id ?? CURRENT_USER_ID}`);
      if (stored) return JSON.parse(stored);
    } catch {}
    return [];
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_LISTINGS, JSON.stringify(listings));
  }, [listings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_RENTALS, JSON.stringify(myRentals));
  }, [myRentals]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(savedKeyRef.current);
      setSavedIds(stored ? JSON.parse(stored) : []);
    } catch {
      setSavedIds([]);
    }
  }, [currentUserId]);

  const myListings = listings.filter((l) => l.ownerId === currentUserId);

  const addListing = useCallback(
    (data: Omit<Listing, "id" | "ownerId" | "ownerName" | "createdAt" | "rating" | "reviewCount">): string => {
      const ownerName = profile?.full_name ?? "You";
      const newListing: Listing = {
        ...data,
        id: Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
        ownerId: currentUserId,
        ownerName,
        createdAt: Date.now(),
        rating: 0,
        reviewCount: 0,
      };
      setListings((prev) => [newListing, ...prev]);
      return newListing.id;
    },
    [currentUserId, profile?.full_name]
  );

  const updateListing = useCallback(
    (id: string, updates: Partial<Pick<Listing, "title" | "description" | "category" | "rentalPricingType" | "rentalPrice" | "location" | "status">>) => {
      setListings((prev) => prev.map((l) => (l.id === id ? { ...l, ...updates } : l)));
    },
    []
  );

  const deleteListing = useCallback(async (id: string) => {
    try {
      await fetch(apiUrl(`/listings/${id}/images`), { method: "DELETE" });
    } catch {}
    setListings((prev) => prev.filter((l) => l.id !== id));
  }, []);

  const addRental = useCallback((data: Omit<Rental, "id" | "createdAt">) => {
    const newRental: Rental = {
      ...data,
      id: Date.now().toString() + Math.random().toString(36).substring(2, 6),
      createdAt: Date.now(),
    };
    setMyRentals((prev) => [newRental, ...prev]);
  }, []);

  const toggleSaved = useCallback((id: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id];
      localStorage.setItem(savedKeyRef.current, JSON.stringify(next));
      return next;
    });
  }, []);

  const isSaved = useCallback((id: string) => savedIds.includes(id), [savedIds]);
  const getSavedListings = useCallback(() => listings.filter((l) => savedIds.includes(l.id)), [listings, savedIds]);
  const getListingById = useCallback((id: string) => listings.find((l) => l.id === id), [listings]);

  return (
    <ListingsContext.Provider
      value={{
        listings,
        myListings,
        myRentals,
        savedIds,
        addListing,
        updateListing,
        deleteListing,
        addRental,
        toggleSaved,
        isSaved,
        getSavedListings,
        getListingById,
      }}
    >
      {children}
    </ListingsContext.Provider>
  );
}

export function useListings() {
  const ctx = useContext(ListingsContext);
  if (!ctx) throw new Error("useListings must be used within ListingsProvider");
  return ctx;
}
