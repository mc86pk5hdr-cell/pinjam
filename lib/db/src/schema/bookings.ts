import { integer, numeric, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const bookingsTable = pgTable("bookings", {
  id: text("id").primaryKey(),
  listingId: text("listing_id").notNull(),
  listingTitle: text("listing_title").notNull(),
  renterId: text("renter_id").notNull(),
  ownerId: text("owner_id").notNull(),
  startDate: timestamp("start_date", { withTimezone: true }).notNull(),
  endDate: timestamp("end_date", { withTimezone: true }).notNull(),
  days: integer("days").notNull(),
  pricePerDay: numeric("price_per_day", { precision: 10, scale: 2 }).notNull(),
  rentalPricingType: text("rental_pricing_type").notNull().default("daily"),
  rentalPrice: numeric("rental_price", { precision: 10, scale: 2 }),
  totalAmount: numeric("total_amount", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").notNull().default("USD"),
  // status: pending_payment | confirmed (paid, active) | returned (renter marked, awaiting verify) | closed (lister verified) | cancelled | expired | failed
  status: text("status").notNull().default("pending_payment"),
  // Cumulative late fee, finalized when the lister confirms return. Computed live for display.
  lateFee: numeric("late_fee", { precision: 10, scale: 2 }).notNull().default("0"),
  returnedAt: timestamp("returned_at", { withTimezone: true }),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  paymentReference: text("payment_reference"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const insertBookingSchema = createInsertSchema(bookingsTable).omit({
  createdAt: true,
  updatedAt: true,
});
export type InsertBooking = z.infer<typeof insertBookingSchema>;
export type Booking = typeof bookingsTable.$inferSelect;
