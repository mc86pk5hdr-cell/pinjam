import { boolean, numeric, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const listingsTable = pgTable("listings", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  subcategory: text("subcategory"),
  rentalPricingType: text("rental_pricing_type").notNull().default("daily"),
  rentalPrice: numeric("rental_price", { precision: 10, scale: 2 }).notNull(),
  location: text("location").notNull(),
  // Approximate (area-level) coordinates for the map view & distance filter.
  // Snapped to the general area by reverse geocoding — never the exact address.
  latitude: numeric("latitude", { precision: 10, scale: 7 }),
  longitude: numeric("longitude", { precision: 10, scale: 7 }),
  imageColor: text("image_color").notNull().default("#6366F1"),
  ownerId: text("owner_id").notNull(),
  ownerName: text("owner_name").notNull(),
  // Item lifecycle status (single source of truth). One of:
  // available | reserved | rented_out | due_soon | overdue | return_pending | unavailable | lost_damaged
  // Date-dependent values (reserved/rented_out/due_soon/overdue) are recomputed at read-time from the active booking dates.
  status: text("status").notNull().default("available"),
  // Replacement value of the item, used to cap cumulative late fees. Null = no cap.
  replacementValue: numeric("replacement_value", { precision: 10, scale: 2 }),
  moderationStatus: text("moderation_status").notNull().default("pending"),
  rejectionReason: text("rejection_reason"),
  rating: numeric("rating", { precision: 3, scale: 2 }).notNull().default("0"),
  reviewCount: numeric("review_count", { precision: 10, scale: 0 }).notNull().default("0"),
  isDeleted: boolean("is_deleted").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type Listing = typeof listingsTable.$inferSelect;
export type InsertListing = typeof listingsTable.$inferInsert;
