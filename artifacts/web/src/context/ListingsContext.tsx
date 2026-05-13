import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { normalizeCategorySlug, SEED_LISTINGS } from "@workspace/shared";
import type { Listing, Rental } from "@workspace/shared";
import { apiUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export type { Listing, Rental };

export interface ListingImage {
  localUri?: string;
  objectPath: string;
  isCover: boolean;
  sortOrder: number;
}

const CURRENT_USER_ID = "user_me";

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
    const toHydrate = listings.filter((l) => !l.images?.length);
    if (toHydrate.length === 0) return;
    toHydrate.forEach(async (l) => {
      try {
        const res = await fetch(apiUrl(`/listings/${l.id}/images`));
        if (!res.ok) return;
        const data = await res.json();
        if (data?.images?.length > 0) {
          setListings((prev) =>
            prev.map((p) => (p.id === l.id ? { ...p, images: data.images } : p))
          );
        }
      } catch {}
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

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
