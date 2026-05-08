import { boolean, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const listingImagesTable = pgTable("listing_images", {
  id: text("id").primaryKey(),
  listingId: text("listing_id").notNull(),
  objectPath: text("object_path").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isCover: boolean("is_cover").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
