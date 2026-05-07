import { boolean, integer, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const reviewsTable = pgTable(
  "reviews",
  {
    id: text("id").primaryKey(),
    bookingId: text("booking_id").notNull(),
    listingId: text("listing_id").notNull(),
    listingTitle: text("listing_title").notNull(),
    reviewerId: text("reviewer_id").notNull(),
    reviewerName: text("reviewer_name").notNull(),
    reviewerRole: text("reviewer_role").notNull(), // "renter" | "owner"
    revieweeId: text("reviewee_id").notNull(),
    revieweeName: text("reviewee_name").notNull(),
    rating: integer("rating").notNull(), // 1-5
    communicationRating: integer("communication_rating"),
    accuracyRating: integer("accuracy_rating"),
    punctualityRating: integer("punctuality_rating"),
    cleanlinessRating: integer("cleanliness_rating"),
    reviewText: text("review_text"),
    isHidden: boolean("is_hidden").notNull().default(false),
    moderationStatus: text("moderation_status").notNull().default("approved"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("reviews_booking_reviewer_unique").on(
      table.bookingId,
      table.reviewerId
    ),
  ]
);

export type Review = typeof reviewsTable.$inferSelect;
