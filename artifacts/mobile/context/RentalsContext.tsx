import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useAuth } from "@/context/AuthContext";
import {
  getCategoryColor,
  normalizeCategorySlug,
} from "@/constants/categories";
import { migrateToSupportedPricingType } from "@/constants/pricing";
import type { RentalPricingType } from "@/constants/pricing";
import { supabase } from "@/lib/supabase";

export type Category = string;

export type ListingStatus = "available" | "rented" | "pending";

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
  category: Category;
  subcategory?: string;
  rentalPricingType: RentalPricingType;
  rentalPrice: number;
  /** @deprecated migrated to rentalPricingType + rentalPrice */
  pricePerDay?: number;
  location: string;
  imageColor: string;
  images?: ListingImage[];
  ownerId: string;
  ownerName: string;
  status: ListingStatus;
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

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  joinedAt: number;
  totalListings: number;
  totalRentals: number;
  rating: number;
}

export const CURRENT_USER_ID = "user_me";

const MOCK_USER: User = {
  id: CURRENT_USER_ID,
  name: "Alex Johnson",
  email: "alex@example.com",
  phone: "+1 (555) 234-5678",
  joinedAt: Date.now() - 86400000 * 180,
  totalListings: 4,
  totalRentals: 12,
  rating: 4.9,
};

export const CATEGORY_COLORS: Record<string, string> = {
  "audio-equipment": "#6366F1",
  "baby-kids": "#F97316",
  "bags-accessories": "#EC4899",
  "bicycles": "#EF4444",
  "books-education": "#84CC16",
  "business-equipment": "#64748B",
  "cameras-drones": "#6366F1",
  "car-accessories": "#3B82F6",
  "clothing": "#EC4899",
  "collectibles": "#A855F7",
  "computers-laptops": "#6366F1",
  "construction-equipment": "#92400E",
  "electronics": "#6366F1",
  "event-wedding": "#F43F5E",
  "fashion": "#EC4899",
  "furniture": "#8B5CF6",
  "gaming": "#6366F1",
  "gardening": "#16A34A",
  "health-beauty": "#14B8A6",
  "home-appliances": "#8B5CF6",
  "home-living": "#8B5CF6",
  "industrial-equipment": "#78716C",
  "kitchen-equipment": "#8B5CF6",
  "luxury-items": "#D97706",
  "medical-equipment": "#14B8A6",
  "motorcycle-accessories": "#3B82F6",
  "musical-instruments": "#A855F7",
  "office-equipment": "#64748B",
  "others": "#94A3B8",
  "outdoor-camping": "#10B981",
  "party-supplies": "#F97316",
  "pet-supplies": "#F59E0B",
  "phones-tablets": "#6366F1",
  "photography-equipment": "#0EA5E9",
  "services": "#64748B",
  "shoes": "#EC4899",
  "sports-fitness": "#EF4444",
  "storage-moving": "#64748B",
  "tools-equipment": "#F59E0B",
  "toys-games": "#F97316",
  "travel-luggage": "#0EA5E9",
  "vehicles": "#3B82F6",
  // legacy
  "electronics_old": "#6366F1",
  "tools": "#F59E0B",
  "outdoors": "#10B981",
  "vehicles_old": "#3B82F6",
  "clothing_old": "#EC4899",
  "furniture_old": "#8B5CF6",
  "sports": "#EF4444",
  "other": "#94A3B8",
};

interface ListingApiRow {
  id: string;
  title: string;
  description: string;
  category: string;
  subcategory?: string;
  rentalPricingType: string;
  rentalPrice: number | string;
  location: string;
  imageColor: string;
  ownerId: string;
  ownerName: string;
  status: string;
  rating: number | string;
  reviewCount: number | string;
  createdAt: number;
  images?: ListingImage[];
}

function normalizeApiListing(raw: ListingApiRow): Listing {
  return {
    ...raw,
    category: normalizeCategorySlug(raw.category),
    rentalPricingType: migrateToSupportedPricingType(raw.rentalPricingType),
    rentalPrice: Number(raw.rentalPrice),
    rating: Number(raw.rating ?? 0),
    reviewCount: Number(raw.reviewCount ?? 0),
    images: raw.images ?? [],
  } as Listing;
}

const SEED_RENTALS: Rental[] = [
  {
    id: "r1",
    listingId: "l1",
    listingTitle: "Sony A7III Camera Kit",
    listingColor: "#6366F1",
    ownerId: "user_2",
    ownerName: "Maria Chen",
    renterId: CURRENT_USER_ID,
    startDate: Date.now() - 86400000 * 5,
    endDate: Date.now() - 86400000 * 2,
    totalPrice: 255,
    status: "completed",
    createdAt: Date.now() - 86400000 * 7,
  },
  {
    id: "r2",
    listingId: "l3",
    listingTitle: "4-Person Camping Tent",
    listingColor: "#10B981",
    ownerId: "user_4",
    ownerName: "Sam Rivera",
    renterId: CURRENT_USER_ID,
    startDate: Date.now() + 86400000 * 3,
    endDate: Date.now() + 86400000 * 7,
    totalPrice: 120,
    status: "active",
    createdAt: Date.now() - 86400000 * 1,
  },
];

interface RentalsContextType {
  listings: Listing[];
  myListings: Listing[];
  myRentals: Rental[];
  savedIds: string[];
  currentUser: User;
  listingsLoading: boolean;
  addListing: (
    listing: Omit<Listing, "id" | "ownerId" | "ownerName" | "createdAt" | "rating" | "reviewCount">
  ) => Promise<string>;
  updateListing: (id: string, updates: Partial<Pick<Listing, "title" | "description" | "category" | "rentalPricingType" | "rentalPrice" | "location" | "status">>) => void;
  deleteListing: (id: string) => Promise<void>;
  addRental: (rental: Omit<Rental, "id" | "createdAt">) => void;
  toggleSaved: (id: string) => void;
  isSaved: (id: string) => boolean;
  getSavedListings: () => Listing[];
  getListingById: (id: string) => Listing | undefined;
  updateUser: (updates: Partial<User>) => void;
  refreshListings: () => Promise<void>;
}

const RentalsContext = createContext<RentalsContextType | undefined>(undefined);

const API_BASE = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

async function getAccessToken(): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

export function RentalsProvider({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();
  const currentUserId = user?.id ?? CURRENT_USER_ID;

  const [listings, setListings] = useState<Listing[]>([]);
  const [listingsLoading, setListingsLoading] = useState(true);
  const [myRentals, setMyRentals] = useState<Rental[]>(SEED_RENTALS);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [currentUser, setCurrentUser] = useState<User>(MOCK_USER);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [storedRentals, storedSaved, storedUser] = await Promise.all([
          AsyncStorage.getItem("rentit_my_rentals"),
          AsyncStorage.getItem("rentit_saved"),
          AsyncStorage.getItem("rentit_user"),
        ]);
        if (storedRentals) setMyRentals(JSON.parse(storedRentals));
        if (storedSaved) setSavedIds(JSON.parse(storedSaved));
        if (storedUser) setCurrentUser(JSON.parse(storedUser));
      } catch {
        // ignore storage errors
      } finally {
        setLoaded(true);
      }
    };
    load();
  }, []);

  const fetchListings = useCallback(async () => {
    setListingsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/listings`);
      if (!res.ok) throw new Error("Failed to fetch listings");
      const data = await res.json();
      setListings((data.listings ?? []).map(normalizeApiListing));
    } catch (err) {
      console.error("RentalsContext: failed to load listings", err);
    } finally {
      setListingsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem("rentit_my_rentals", JSON.stringify(myRentals));
  }, [myRentals, loaded]);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem("rentit_saved", JSON.stringify(savedIds));
  }, [savedIds, loaded]);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem("rentit_user", JSON.stringify(currentUser));
  }, [currentUser, loaded]);

  const myListings = listings.filter((l) => l.ownerId === currentUserId);

  const addListing = useCallback(
    async (
      data: Omit<Listing, "id" | "ownerId" | "ownerName" | "createdAt" | "rating" | "reviewCount">
    ): Promise<string> => {
      const token = await getAccessToken();
      const ownerName = profile?.full_name ?? currentUser.name;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`${API_BASE}/api/listings`, {
        method: "POST",
        headers,
        body: JSON.stringify({ ...data, ownerName }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as { error?: string; missingFields?: string[] };
        const error = new Error(err.error ?? "Failed to create listing") as Error & { missingFields?: string[] };
        if (err.missingFields?.length) error.missingFields = err.missingFields;
        throw error;
      }

      const { listing } = await res.json() as { listing: ListingApiRow };
      const normalized = normalizeApiListing(listing);
      setListings((prev) => [normalized, ...prev]);
      return normalized.id;
    },
    [currentUserId, profile?.full_name, currentUser.name]
  );

  const updateListing = useCallback(
    (id: string, updates: Partial<Pick<Listing, "title" | "description" | "category" | "rentalPricingType" | "rentalPrice" | "location" | "status">>) => {
      setListings((prev) =>
        prev.map((l) => (l.id === id ? { ...l, ...updates } : l))
      );
    },
    []
  );

  const deleteListing = useCallback(async (id: string) => {
    const token = await getAccessToken();
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const res = await fetch(`${API_BASE}/api/listings/${id}`, { method: "DELETE", headers });
    if (!res.ok && res.status !== 404) {
      throw new Error("Failed to delete listing");
    }
    setListings((prev) => prev.filter((l) => l.id !== id));
  }, []);

  const addRental = useCallback(
    (data: Omit<Rental, "id" | "createdAt">) => {
      const newRental: Rental = {
        ...data,
        id: Date.now().toString() + Math.random().toString(36).substr(2, 6),
        createdAt: Date.now(),
      };
      setMyRentals((prev) => [newRental, ...prev]);
    },
    []
  );

  const toggleSaved = useCallback((id: string) => {
    setSavedIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }, []);

  const isSaved = useCallback(
    (id: string) => savedIds.includes(id),
    [savedIds]
  );

  const getSavedListings = useCallback(
    () => listings.filter((l) => savedIds.includes(l.id)),
    [listings, savedIds]
  );

  const getListingById = useCallback(
    (id: string) => listings.find((l) => l.id === id),
    [listings]
  );

  const updateUser = useCallback((updates: Partial<User>) => {
    setCurrentUser((prev) => ({ ...prev, ...updates }));
  }, []);

  return (
    <RentalsContext.Provider
      value={{
        listings,
        myListings,
        myRentals,
        savedIds,
        currentUser,
        listingsLoading,
        addListing,
        updateListing,
        deleteListing,
        addRental,
        toggleSaved,
        isSaved,
        getSavedListings,
        getListingById,
        updateUser,
        refreshListings: fetchListings,
      }}
    >
      {children}
    </RentalsContext.Provider>
  );
}

export function useRentals() {
  const ctx = useContext(RentalsContext);
  if (!ctx) throw new Error("useRentals must be used inside RentalsProvider");
  return ctx;
}
