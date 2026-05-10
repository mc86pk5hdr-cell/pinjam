import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useAuth } from "@/context/AuthContext";

export type Category =
  | "electronics"
  | "tools"
  | "outdoors"
  | "vehicles"
  | "clothing"
  | "furniture"
  | "sports"
  | "other";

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
  pricePerDay: number;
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
  bookingId?: string; // DB booking ID — present for bookings made via payment flow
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

export const CURRENT_USER_ID = "user_me"; // fallback; real ID comes from AuthContext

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

const CATEGORY_COLORS: Record<Category, string> = {
  electronics: "#6366F1",
  tools: "#F59E0B",
  outdoors: "#10B981",
  vehicles: "#3B82F6",
  clothing: "#EC4899",
  furniture: "#8B5CF6",
  sports: "#EF4444",
  other: "#64748B",
};

const SEED_LISTINGS: Listing[] = [
  {
    id: "l1",
    title: "Sony A7III Camera Kit",
    description:
      "Professional mirrorless camera with 28-70mm lens, 2 batteries, and charger. Perfect for events, travel, and portrait photography.",
    category: "electronics",
    pricePerDay: 85,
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
    category: "tools",
    pricePerDay: 45,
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
    category: "outdoors",
    pricePerDay: 30,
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
    pricePerDay: 120,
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
    category: "sports",
    pricePerDay: 35,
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
    category: "electronics",
    pricePerDay: 60,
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
    category: "outdoors",
    pricePerDay: 50,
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
    category: "electronics",
    pricePerDay: 55,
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
    category: "tools",
    pricePerDay: 40,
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
  updateListing: (id: string, updates: Partial<Pick<Listing, "title" | "description" | "category" | "pricePerDay" | "location" | "status">>) => void;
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
        if (storedListings) setListings(JSON.parse(storedListings));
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
        id: Date.now().toString() + Math.random().toString(36).substr(2, 6),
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
    (id: string, updates: Partial<Pick<Listing, "title" | "description" | "category" | "pricePerDay" | "location" | "status">>) => {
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
      // best-effort — remove from local state regardless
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
  const context = useContext(RentalsContext);
  if (!context) {
    throw new Error("useRentals must be used within RentalsProvider");
  }
  return context;
}

export { CATEGORY_COLORS };
