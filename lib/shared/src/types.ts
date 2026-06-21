import type { RentalPricingType } from "./pricing";

export type Category = string;

/**
 * Item lifecycle status (single source of truth for an item's availability).
 * Date-dependent values (reserved/rented_out/due_soon/overdue) are derived at
 * read-time from the active booking's start and due dates.
 */
export type ItemStatus =
  | "available"
  | "reserved"
  | "rented_out"
  | "due_soon"
  | "overdue"
  | "return_pending"
  | "unavailable"
  | "lost_damaged";

export type ListingStatus = ItemStatus;

export type ModerationStatus = "pending" | "approved" | "rejected";

export const ITEM_STATUS_LABELS: Record<ItemStatus, string> = {
  available: "Available",
  reserved: "Reserved",
  rented_out: "Rented Out",
  due_soon: "Due Soon",
  overdue: "Overdue",
  return_pending: "Return Pending Verification",
  unavailable: "Unavailable",
  lost_damaged: "Lost/Damaged",
};

/** Late-fee / grace-period constants (days). */
export const RENTAL_GRACE_DAYS = 3;
export const RENTAL_DUE_SOON_DAYS = 3;
export const RENTAL_LATE_FEE_RATE = 0.1;

export interface ListingImage {
  id?: string;
  localUri?: string;
  objectPath: string;
  isCover: boolean;
  sortOrder: number;
}

export interface ActiveBookingSummary {
  id: string;
  renterId: string;
  startDate: number;
  /** Due date (= booking end date). */
  endDate: number;
  totalAmount: number;
  lateFee: number;
}

export interface Listing {
  id: string;
  title: string;
  description: string;
  category: Category;
  subcategory?: string;
  rentalPricingType: RentalPricingType;
  rentalPrice: number;
  /** Replacement value of the item; caps cumulative late fees. */
  replacementValue?: number | null;
  /** @deprecated migrated to rentalPricingType + rentalPrice */
  pricePerDay?: number;
  location: string;
  /** Approximate area-level coordinates for the map view & distance filter. */
  latitude?: number | null;
  longitude?: number | null;
  imageColor: string;
  images?: ListingImage[];
  ownerId: string;
  ownerName: string;
  status: ListingStatus;
  moderationStatus: ModerationStatus;
  rejectionReason?: string | null;
  /** The active (paid, not yet closed) booking for this item, if any. */
  activeBooking?: ActiveBookingSummary | null;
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

export interface UserProfile {
  id: string;
  full_name: string | null;
  username: string | null;
  email: string | null;
  phone_number: string | null;
  profile_photo: string | null;
  bio: string | null;
  joined_date: string | null;
  average_rating: number;
  total_reviews: number;
  completed_rentals: number;
  is_verified: boolean;
  is_admin: boolean;
}

export const ADMIN_EMAIL = "hambaallah@me.com";

export const SEED_LISTINGS: Listing[] = [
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
    ownerId: "user_9",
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
    ownerId: "user_9",
    ownerName: "Alex Johnson",
    status: "available",
    createdAt: Date.now() - 86400000 * 25,
    rating: 4.5,
    reviewCount: 15,
  },
];
