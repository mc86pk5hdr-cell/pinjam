import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { normalizeCategorySlug } from "@workspace/shared";
import type { Listing, Rental, ActiveBookingSummary } from "@workspace/shared";
import { apiUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

export type { Listing, Rental };

export interface ListingImage {
  localUri?: string;
  objectPath: string;
  isCover: boolean;
  sortOrder: number;
}

interface ListingApiRow {
  id: string;
  title: string;
  description: string;
  category: string;
  subcategory?: string;
  rentalPricingType: string;
  rentalPrice: number | string;
  replacementValue?: number | string | null;
  location: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
  imageColor: string;
  ownerId: string;
  ownerName: string;
  status: string;
  moderationStatus?: string;
  rejectionReason?: string | null;
  rating: number | string;
  reviewCount: number | string;
  createdAt: number;
  images?: ListingImage[];
  activeBooking?: ActiveBookingSummary | null;
}

const STORAGE_KEY_RENTALS = "pinjam_web_rentals";
const STORAGE_KEY_SAVED = "pinjam_web_saved";

interface ListingsContextType {
  listings: Listing[];
  myListings: Listing[];
  myRentals: Rental[];
  savedIds: string[];
  loading: boolean;
  myListingsLoaded: boolean;
  addListing: (
    data: Omit<Listing, "id" | "ownerId" | "ownerName" | "createdAt" | "rating" | "reviewCount">,
    token?: string | null
  ) => Promise<string>;
  updateListing: (
    id: string,
    updates: Partial<Pick<Listing, "title" | "description" | "category" | "rentalPricingType" | "rentalPrice" | "replacementValue" | "location" | "latitude" | "longitude" | "status">>
  ) => Promise<void>;
  deleteListing: (id: string) => Promise<void>;
  refreshMyListings: () => Promise<void>;
  addRental: (rental: Omit<Rental, "id" | "createdAt">) => void;
  toggleSaved: (id: string) => void;
  isSaved: (id: string) => boolean;
  getSavedListings: () => Listing[];
  getListingById: (id: string) => Listing | undefined;
  refreshListings: () => Promise<void>;
  /** Set of user IDs whose profile is verified (for showing verified badges). */
  verifiedOwnerIds: Set<string>;
}

const ListingsContext = createContext<ListingsContextType | undefined>(undefined);

function normalizeApiListing(raw: ListingApiRow): Listing {
  return {
    ...raw,
    category: normalizeCategorySlug(raw.category),
    rentalPrice: Number(raw.rentalPrice),
    replacementValue:
      raw.replacementValue != null ? Number(raw.replacementValue) : null,
    latitude: raw.latitude != null ? Number(raw.latitude) : null,
    longitude: raw.longitude != null ? Number(raw.longitude) : null,
    activeBooking: raw.activeBooking ?? null,
    moderationStatus: (raw.moderationStatus ?? "approved") as Listing["moderationStatus"],
    rejectionReason: raw.rejectionReason ?? null,
    rating: Number(raw.rating ?? 0),
    reviewCount: Number(raw.reviewCount ?? 0),
    images: raw.images ?? [],
  } as Listing;
}

export function ListingsProvider({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();
  const currentUserId = user?.id ?? "";

  const [listings, setListings] = useState<Listing[]>([]);
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [myListingsLoaded, setMyListingsLoaded] = useState(false);
  const [verifiedOwnerIds, setVerifiedOwnerIds] = useState<Set<string>>(new Set());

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
      const stored = localStorage.getItem(`${STORAGE_KEY_SAVED}_${user?.id ?? ""}`);
      if (stored) return JSON.parse(stored);
    } catch {}
    return [];
  });

  const fetchListings = useCallback(async () => {
    try {
      const res = await fetch(apiUrl("/listings"));
      if (!res.ok) throw new Error("Failed to fetch listings");
      const data = await res.json();
      setListings((data.listings ?? []).map(normalizeApiListing));
    } catch (err) {
      console.error("ListingsContext: failed to load listings", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchMyListings = useCallback(async () => {
    if (!currentUserId) {
      setMyListings([]);
      setMyListingsLoaded(true);
      return;
    }
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setMyListings([]);
        setMyListingsLoaded(true);
        return;
      }
      const res = await fetch(apiUrl("/listings/mine"), {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) throw new Error("Failed to fetch my listings");
      const data = await res.json();
      setMyListings((data.listings ?? []).map(normalizeApiListing));
    } catch (err) {
      console.error("ListingsContext: failed to load my listings", err);
    } finally {
      setMyListingsLoaded(true);
    }
  }, [currentUserId]);

  const fetchVerifiedOwners = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id")
        .eq("is_verified", true);
      if (error) throw error;
      setVerifiedOwnerIds(new Set((data ?? []).map((r: { id: string }) => r.id)));
    } catch (err) {
      console.error("ListingsContext: failed to load verified owners", err);
    }
  }, []);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  useEffect(() => {
    fetchVerifiedOwners();
  }, [fetchVerifiedOwners, profile?.is_verified]);

  useEffect(() => {
    fetchMyListings();
  }, [fetchMyListings]);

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

  const addListing = useCallback(
    async (
      data: Omit<Listing, "id" | "ownerId" | "ownerName" | "createdAt" | "rating" | "reviewCount">,
      token?: string | null
    ): Promise<string> => {
      const ownerName = profile?.full_name ?? user?.email ?? "You";
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(apiUrl("/listings"), {
        method: "POST",
        headers,
        body: JSON.stringify({
          ...data,
          ownerName,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const error = new Error(err.error ?? "Failed to create listing") as Error & { missingFields?: string[] };
        if (err.missingFields?.length) error.missingFields = err.missingFields;
        throw error;
      }

      const { listing } = await res.json();
      const normalized = normalizeApiListing(listing);
      // New listings are pending moderation: keep out of the public array,
      // but surface in the owner's "my listings" view immediately.
      setMyListings((prev) => [normalized, ...prev]);
      return normalized.id;
    },
    [currentUserId, profile?.full_name, user?.email]
  );

  const updateListing = useCallback(
    async (
      id: string,
      updates: Partial<Pick<Listing, "title" | "description" | "category" | "rentalPricingType" | "rentalPrice" | "replacementValue" | "location" | "latitude" | "longitude" | "status">>
    ) => {
      const { data: { session } } = await supabase.auth.getSession();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (session?.access_token) headers["Authorization"] = `Bearer ${session.access_token}`;

      const res = await fetch(apiUrl(`/listings/${id}`), {
        method: "PATCH",
        headers,
        body: JSON.stringify(updates),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Failed to update listing");
      }

      const { listing } = await res.json();
      const normalized = normalizeApiListing(listing);
      // Edited listings revert to pending, so drop them from the public array
      // until re-approved and update the owner's view.
      setListings((prev) => prev.filter((l) => l.id !== id));
      setMyListings((prev) => prev.map((l) => (l.id === id ? normalized : l)));
    },
    []
  );

  const deleteListing = useCallback(async (id: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    const headers: Record<string, string> = {};
    if (session?.access_token) headers["Authorization"] = `Bearer ${session.access_token}`;

    const res = await fetch(apiUrl(`/listings/${id}`), { method: "DELETE", headers });
    if (!res.ok && res.status !== 404) {
      throw new Error("Failed to delete listing");
    }
    setListings((prev) => prev.filter((l) => l.id !== id));
    setMyListings((prev) => prev.filter((l) => l.id !== id));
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
  const getListingById = useCallback(
    (id: string) => listings.find((l) => l.id === id) ?? myListings.find((l) => l.id === id),
    [listings, myListings]
  );
  const refreshListings = useCallback(() => fetchListings(), [fetchListings]);
  const refreshMyListings = useCallback(() => fetchMyListings(), [fetchMyListings]);

  return (
    <ListingsContext.Provider
      value={{
        listings,
        myListings,
        myRentals,
        savedIds,
        loading,
        myListingsLoaded,
        addListing,
        updateListing,
        deleteListing,
        refreshMyListings,
        addRental,
        toggleSaved,
        isSaved,
        getSavedListings,
        getListingById,
        refreshListings,
        verifiedOwnerIds,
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
