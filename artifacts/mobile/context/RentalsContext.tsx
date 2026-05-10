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

function migrateListings(raw: Listing[]): Listing[] {
  return raw.map((l) => {
    const migrated: Listing = {
      ...l,
      category: normalizeCategorySlug(l.category),
    };
    if (!migrated.rentalPricingType || !migrated.rentalPrice) {
      migrated.rentalPricingType = "daily";
      migrated.rentalPrice = l.pricePerDay ?? l.rentalPrice ?? 0;
    } else {
      migrated.rentalPricingType = migrateToSupportedPricingType(migrated.rentalPricingType);
    }
    return migrated;
  });
}

const SEED_LISTINGS: Listing[] = [
  {
    id: "l1",
    title: "Sony A7III Camera Kit",
    description:
      "Professional mirrorless camera with 28-70mm lens, 2 batteries, and charger. Perfect for events, travel, and portrait photography.",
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
    description:
      "Complete 20V MAX cordless combo kit: drill, circular saw, reciprocating saw, jig saw, and oscillating tool. All batteries included.",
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
    description:
      "REI Passage 4 tent, perfect for car camping or backpacking. Includes rainfly and footprint. Easy 20-min setup.",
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
    description:
      "2022 Tesla Model 3 Long Range. 358-mile range, autopilot, premium audio. Perfect for road trips and weekend getaways.",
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
    description:
      "2023 Trek Marlin 7 hardtail mountain bike, size M/L. 29\" wheels, hydraulic disc brakes. Helmet included.",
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
    description:
      "4K/60fps drone with obstacle avoidance, 34-min flight time. Includes 2 batteries, ND filter set, and carry case.",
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
    description:
      "10'6\" all-around inflatable SUP. Includes pump, paddle, leash, and carry bag. Great for beginners and experts alike.",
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
    description:
      "Professional telephoto zoom lens. Ideal for sports, wildlife, and portraits. Works with Nikon F-mount cameras.",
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
    description:
      "Electric pressure washer. Perfect for decks, driveways, fences, and cars. Includes multiple spray nozzles.",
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
  addListing: (
    listing: Omit<Listing, "id" | "ownerId" | "ownerName" | "createdAt" | "rating" | "reviewCount">
  ) => string;
  updateListing: (id: string, updates: Partial<Pick<Listing, "title" | "description" | "category" | "rentalPricingType" | "rentalPrice" | "location" | "status">>) => void;
  deleteListing: (id: string) => Promise<void>;
  addRental: (rental: Omit<Rental, "id" | "createdAt">) => void;
  toggleSaved: (id: string) => void;
  isSaved: (id: string) => boolean;
  getSavedListings: () => Listing[];
  getListingById: (id: string) => Listing | undefined;
  updateUser: (updates: Partial<User>) => void;
}

const RentalsContext = createContext<RentalsContextType | undefined>(undefined);

export function RentalsProvider({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();
  const currentUserId = user?.id ?? CURRENT_USER_ID;

  const [listings, setListings] = useState<Listing[]>(SEED_LISTINGS);
  const [myRentals, setMyRentals] = useState<Rental[]>(SEED_RENTALS);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [currentUser, setCurrentUser] = useState<User>(MOCK_USER);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [storedListings, storedRentals, storedSaved, storedUser] =
          await Promise.all([
            AsyncStorage.getItem("rentit_listings"),
            AsyncStorage.getItem("rentit_my_rentals"),
            AsyncStorage.getItem("rentit_saved"),
            AsyncStorage.getItem("rentit_user"),
          ]);
        if (storedListings) setListings(migrateListings(JSON.parse(storedListings)));
        if (storedRentals) setMyRentals(JSON.parse(storedRentals));
        if (storedSaved) setSavedIds(JSON.parse(storedSaved));
        if (storedUser) setCurrentUser(JSON.parse(storedUser));
      } catch (e) {
      } finally {
        setLoaded(true);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem("rentit_listings", JSON.stringify(listings));
  }, [listings, loaded]);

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
    (
      data: Omit<Listing, "id" | "ownerId" | "ownerName" | "createdAt" | "rating" | "reviewCount">
    ): string => {
      const ownerName = profile?.full_name ?? currentUser.name;
      const newListing: Listing = {
        ...data,
        id: Date.now().toString(36) + Math.random().toString(36).substr(2, 6),
        ownerId: currentUserId,
        ownerName,
        createdAt: Date.now(),
        rating: 0,
        reviewCount: 0,
      };
      setListings((prev) => [newListing, ...prev]);
      return newListing.id;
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
    const base = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
    try {
      await fetch(`${base}/api/listings/${id}/images`, { method: "DELETE" });
    } catch {
      // best-effort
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
        addListing,
        updateListing,
        deleteListing,
        addRental,
        toggleSaved,
        isSaved,
        getSavedListings,
        getListingById,
        updateUser,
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
