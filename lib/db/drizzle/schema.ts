import { pgTable, text, numeric, boolean, timestamp, foreignKey, integer, uniqueIndex } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const listings = pgTable("listings", {
	id: text().primaryKey().notNull(),
	title: text().notNull(),
	description: text().notNull(),
	category: text().notNull(),
	subcategory: text(),
	rentalPricingType: text("rental_pricing_type").default('daily').notNull(),
	rentalPrice: numeric("rental_price", { precision: 10, scale:  2 }).notNull(),
	location: text().notNull(),
	imageColor: text("image_color").default('#6366F1').notNull(),
	ownerId: text("owner_id").notNull(),
	ownerName: text("owner_name").notNull(),
	status: text().default('available').notNull(),
	rating: numeric({ precision: 3, scale:  2 }).default('0').notNull(),
	reviewCount: numeric("review_count", { precision: 10, scale:  0 }).default('0').notNull(),
	isDeleted: boolean("is_deleted").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
});

export const payments = pgTable("payments", {
	id: text().primaryKey().notNull(),
	bookingId: text("booking_id").notNull(),
	merchantReference: text("merchant_reference").notNull(),
	transactionUuid: text("transaction_uuid").notNull(),
	cybersourceTransactionId: text("cybersource_transaction_id"),
	decision: text(),
	reasonCode: text("reason_code"),
	authCode: text("auth_code"),
	amount: numeric({ precision: 10, scale:  2 }).notNull(),
	currency: text().default('USD').notNull(),
	formFieldsJson: text("form_fields_json"),
	callbackPayload: text("callback_payload"),
	status: text().default('pending').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.bookingId],
			foreignColumns: [bookings.id],
			name: "payments_booking_id_bookings_id_fk"
		}),
]);

export const conversations = pgTable("conversations", {
	id: text().primaryKey().notNull(),
	relatedListingId: text("related_listing_id"),
	relatedListingTitle: text("related_listing_title"),
	relatedBookingId: text("related_booking_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
});

export const conversationParticipants = pgTable("conversation_participants", {
	id: text().primaryKey().notNull(),
	conversationId: text("conversation_id").notNull(),
	userId: text("user_id").notNull(),
	userName: text("user_name").notNull(),
	lastReadAt: timestamp("last_read_at", { withTimezone: true, mode: 'string' }),
	joinedAt: timestamp("joined_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.conversationId],
			foreignColumns: [conversations.id],
			name: "conversation_participants_conversation_id_conversations_id_fk"
		}).onDelete("cascade"),
]);

export const messages = pgTable("messages", {
	id: text().primaryKey().notNull(),
	conversationId: text("conversation_id").notNull(),
	senderId: text("sender_id").notNull(),
	senderName: text("sender_name").notNull(),
	text: text().notNull(),
	isDeleted: boolean("is_deleted").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.conversationId],
			foreignColumns: [conversations.id],
			name: "messages_conversation_id_conversations_id_fk"
		}).onDelete("cascade"),
]);

export const listingImages = pgTable("listing_images", {
	id: text().primaryKey().notNull(),
	listingId: text("listing_id").notNull(),
	objectPath: text("object_path").notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	isCover: boolean("is_cover").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
});

export const bookings = pgTable("bookings", {
	id: text().primaryKey().notNull(),
	listingId: text("listing_id").notNull(),
	listingTitle: text("listing_title").notNull(),
	renterId: text("renter_id").notNull(),
	ownerId: text("owner_id").notNull(),
	startDate: timestamp("start_date", { withTimezone: true, mode: 'string' }).notNull(),
	endDate: timestamp("end_date", { withTimezone: true, mode: 'string' }).notNull(),
	days: integer().notNull(),
	pricePerDay: numeric("price_per_day", { precision: 10, scale:  2 }).notNull(),
	totalAmount: numeric("total_amount", { precision: 10, scale:  2 }).notNull(),
	currency: text().default('USD').notNull(),
	status: text().default('pending_payment').notNull(),
	paymentReference: text("payment_reference"),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	rentalPricingType: text("rental_pricing_type").default('daily').notNull(),
	rentalPrice: numeric("rental_price", { precision: 10, scale:  2 }),
});

export const reviews = pgTable("reviews", {
	id: text().primaryKey().notNull(),
	bookingId: text("booking_id").notNull(),
	listingId: text("listing_id").notNull(),
	listingTitle: text("listing_title").notNull(),
	reviewerId: text("reviewer_id").notNull(),
	reviewerName: text("reviewer_name").notNull(),
	reviewerRole: text("reviewer_role").notNull(),
	revieweeId: text("reviewee_id").notNull(),
	revieweeName: text("reviewee_name").notNull(),
	rating: integer().notNull(),
	communicationRating: integer("communication_rating"),
	accuracyRating: integer("accuracy_rating"),
	punctualityRating: integer("punctuality_rating"),
	cleanlinessRating: integer("cleanliness_rating"),
	reviewText: text("review_text"),
	isHidden: boolean("is_hidden").default(false).notNull(),
	moderationStatus: text("moderation_status").default('approved').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("reviews_booking_reviewer_unique").using("btree", table.bookingId.asc().nullsLast().op("text_ops"), table.reviewerId.asc().nullsLast().op("text_ops")),
]);
