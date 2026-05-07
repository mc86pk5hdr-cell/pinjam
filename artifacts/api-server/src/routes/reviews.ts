import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db, reviewsTable, bookingsTable } from "@workspace/db";
import { z } from "zod";

const router: IRouter = Router();

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

// ─── GET /api/reviews/eligibility ─────────────────────────────────────────────
// Check if a user can review a booking:
//  - booking must exist and be "confirmed"
//  - reviewerId must be the renter or the owner on that booking
//  - no existing review for (bookingId, reviewerId)

router.get("/reviews/eligibility", async (req, res): Promise<void> => {
  const bookingId =
    typeof req.query.bookingId === "string" ? req.query.bookingId : null;
  const reviewerId =
    typeof req.query.reviewerId === "string" ? req.query.reviewerId : null;

  if (!bookingId || !reviewerId) {
    res.status(400).json({ error: "bookingId and reviewerId are required" });
    return;
  }

  const [booking] = await db
    .select()
    .from(bookingsTable)
    .where(eq(bookingsTable.id, bookingId))
    .limit(1);

  if (!booking) {
    res.json({ eligible: false, reason: "booking_not_found" });
    return;
  }

  if (booking.status !== "confirmed") {
    res.json({ eligible: false, reason: "booking_not_confirmed" });
    return;
  }

  if (new Date(booking.endDate) > new Date()) {
    res.json({ eligible: false, reason: "rental_not_ended" });
    return;
  }

  const isParticipant =
    booking.renterId === reviewerId || booking.ownerId === reviewerId;
  if (!isParticipant) {
    res.json({ eligible: false, reason: "not_a_participant" });
    return;
  }

  const [existing] = await db
    .select({ id: reviewsTable.id })
    .from(reviewsTable)
    .where(
      and(
        eq(reviewsTable.bookingId, bookingId),
        eq(reviewsTable.reviewerId, reviewerId)
      )
    )
    .limit(1);

  res.json({ eligible: !existing });
});

// ─── POST /api/reviews ─────────────────────────────────────────────────────────
// Create a review for a confirmed booking.
// revieweeId and listingId are derived from the booking — not trusted from client.

const CreateReviewBody = z.object({
  bookingId: z.string().min(1),
  reviewerId: z.string().min(1),
  reviewerName: z.string().min(1).max(120),
  rating: z.number().int().min(1).max(5),
  communicationRating: z.number().int().min(1).max(5).optional(),
  accuracyRating: z.number().int().min(1).max(5).optional(),
  punctualityRating: z.number().int().min(1).max(5).optional(),
  cleanlinessRating: z.number().int().min(1).max(5).optional(),
  reviewText: z.string().max(1000).optional(),
});

router.post("/reviews", async (req, res): Promise<void> => {
  const parsed = CreateReviewBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const {
    bookingId,
    reviewerId,
    reviewerName,
    rating,
    communicationRating,
    accuracyRating,
    punctualityRating,
    cleanlinessRating,
    reviewText,
  } = parsed.data;

  // Load and validate the booking
  const [booking] = await db
    .select()
    .from(bookingsTable)
    .where(eq(bookingsTable.id, bookingId))
    .limit(1);

  if (!booking) {
    res.status(404).json({ error: "Booking not found." });
    return;
  }

  if (booking.status !== "confirmed") {
    res.status(422).json({
      error: "Reviews can only be submitted for confirmed bookings.",
    });
    return;
  }

  if (new Date(booking.endDate) > new Date()) {
    res.status(422).json({
      error: "Reviews can only be submitted after the rental period has ended.",
    });
    return;
  }

  // Validate reviewer is a participant and derive reviewee
  const isRenter = booking.renterId === reviewerId;
  const isOwner = booking.ownerId === reviewerId;

  if (!isRenter && !isOwner) {
    res.status(403).json({
      error: "You are not a participant in this booking.",
    });
    return;
  }

  const reviewerRole = isRenter ? "renter" : "owner";
  const revieweeId = isRenter ? booking.ownerId : booking.renterId;
  // revieweeName is unknown at booking level — accept from client but cap it
  const revieweeName =
    typeof req.body.revieweeName === "string"
      ? req.body.revieweeName.trim().slice(0, 120)
      : "Unknown";

  // Check for duplicate
  const [existing] = await db
    .select({ id: reviewsTable.id })
    .from(reviewsTable)
    .where(
      and(
        eq(reviewsTable.bookingId, bookingId),
        eq(reviewsTable.reviewerId, reviewerId)
      )
    )
    .limit(1);

  if (existing) {
    res.status(409).json({ error: "You have already reviewed this booking." });
    return;
  }

  const id = generateId();
  try {
    await db.insert(reviewsTable).values({
      id,
      bookingId,
      listingId: booking.listingId,
      listingTitle: booking.listingTitle,
      reviewerId,
      reviewerName: reviewerName.trim().slice(0, 120),
      reviewerRole,
      revieweeId,
      revieweeName,
      rating,
      communicationRating: communicationRating ?? null,
      accuracyRating: accuracyRating ?? null,
      punctualityRating: punctualityRating ?? null,
      cleanlinessRating: cleanlinessRating ?? null,
      reviewText: reviewText ? reviewText.trim().slice(0, 1000) : null,
    });
  } catch (err: unknown) {
    // Postgres unique-constraint violation (23505) — concurrent duplicate insert
    if (
      err &&
      typeof err === "object" &&
      "code" in err &&
      (err as { code: string }).code === "23505"
    ) {
      res.status(409).json({ error: "You have already reviewed this booking." });
      return;
    }
    throw err;
  }

  const [review] = await db
    .select()
    .from(reviewsTable)
    .where(eq(reviewsTable.id, id))
    .limit(1);

  req.log.info({ reviewId: id, bookingId, reviewerId }, "Review submitted");
  res.status(201).json(review);
});

// ─── GET /api/reviews ─────────────────────────────────────────────────────────
// ?listingId=   → reviews for a listing (with summary)
// ?userId=&role=reviewee → reviews received by a user (default role)

router.get("/reviews", async (req, res): Promise<void> => {
  const listingId =
    typeof req.query.listingId === "string" ? req.query.listingId : null;
  const userId =
    typeof req.query.userId === "string" ? req.query.userId : null;
  const role =
    typeof req.query.role === "string" ? req.query.role : "reviewee";

  if (!listingId && !userId) {
    res.status(400).json({ error: "listingId or userId is required" });
    return;
  }

  const baseFilter = listingId
    ? eq(reviewsTable.listingId, listingId)
    : role === "reviewer"
    ? eq(reviewsTable.reviewerId, userId!)
    : eq(reviewsTable.revieweeId, userId!);

  const whereClause = and(baseFilter, eq(reviewsTable.isHidden, false));

  const reviews = await db
    .select()
    .from(reviewsTable)
    .where(whereClause)
    .orderBy(desc(reviewsTable.createdAt))
    .limit(50);

  const total = reviews.length;
  const averageRating =
    total > 0
      ? Math.round(
          (reviews.reduce((sum, r) => sum + r.rating, 0) / total) * 10
        ) / 10
      : 0;

  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const r of reviews) {
    distribution[r.rating] = (distribution[r.rating] ?? 0) + 1;
  }

  res.json({ reviews, summary: { total, averageRating, distribution } });
});

export default router;
