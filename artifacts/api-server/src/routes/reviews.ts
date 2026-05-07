import { Router, type IRouter } from "express";
import { and, avg, count, desc, eq } from "drizzle-orm";
import { db, reviewsTable } from "@workspace/db";
import { z } from "zod";

const router: IRouter = Router();

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

function sanitize(str: string): string {
  return str.replace(/[<>]/g, "").trim().slice(0, 1000);
}

// ─── GET /api/reviews/eligibility ─────────────────────────────────────────────
// Returns whether a user can still review a listing
// Eligible = no existing review by this reviewer for this listing

router.get("/reviews/eligibility", async (req, res): Promise<void> => {
  const listingId =
    typeof req.query.listingId === "string" ? req.query.listingId : null;
  const reviewerId =
    typeof req.query.reviewerId === "string" ? req.query.reviewerId : null;

  if (!listingId || !reviewerId) {
    res.status(400).json({ error: "listingId and reviewerId required" });
    return;
  }

  const [existing] = await db
    .select({ id: reviewsTable.id })
    .from(reviewsTable)
    .where(
      and(
        eq(reviewsTable.listingId, listingId),
        eq(reviewsTable.reviewerId, reviewerId)
      )
    )
    .limit(1);

  res.json({ eligible: !existing });
});

// ─── POST /api/reviews ─────────────────────────────────────────────────────────
// Submit a review (one per listing per reviewer)

const CreateReviewBody = z.object({
  listingId: z.string().min(1),
  listingTitle: z.string().min(1),
  reviewerId: z.string().min(1),
  reviewerName: z.string().min(1),
  revieweeId: z.string().min(1),
  revieweeName: z.string().min(1),
  reviewerRole: z.enum(["renter", "owner"]).default("renter"),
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

  const data = parsed.data;

  // Check for duplicate
  const [existing] = await db
    .select({ id: reviewsTable.id })
    .from(reviewsTable)
    .where(
      and(
        eq(reviewsTable.listingId, data.listingId),
        eq(reviewsTable.reviewerId, data.reviewerId)
      )
    )
    .limit(1);

  if (existing) {
    res.status(409).json({ error: "You have already reviewed this listing." });
    return;
  }

  const id = generateId();
  await db.insert(reviewsTable).values({
    id,
    listingId: data.listingId,
    listingTitle: data.listingTitle,
    reviewerId: data.reviewerId,
    reviewerName: data.reviewerName,
    revieweeId: data.revieweeId,
    revieweeName: data.revieweeName,
    reviewerRole: data.reviewerRole,
    rating: data.rating,
    communicationRating: data.communicationRating ?? null,
    accuracyRating: data.accuracyRating ?? null,
    punctualityRating: data.punctualityRating ?? null,
    cleanlinessRating: data.cleanlinessRating ?? null,
    reviewText: data.reviewText ? sanitize(data.reviewText) : null,
  });

  const [review] = await db
    .select()
    .from(reviewsTable)
    .where(eq(reviewsTable.id, id))
    .limit(1);

  res.status(201).json(review);
});

// ─── GET /api/reviews ─────────────────────────────────────────────────────────
// ?listingId=   → reviews for a listing (with summary)
// ?userId=&role=reviewee → reviews received by a user

router.get("/reviews", async (req, res): Promise<void> => {
  const listingId =
    typeof req.query.listingId === "string" ? req.query.listingId : null;
  const userId =
    typeof req.query.userId === "string" ? req.query.userId : null;
  const role =
    typeof req.query.role === "string" ? req.query.role : "reviewee";

  if (!listingId && !userId) {
    res.status(400).json({ error: "listingId or userId required" });
    return;
  }

  const whereClause = listingId
    ? and(eq(reviewsTable.listingId, listingId), eq(reviewsTable.isHidden, false))
    : role === "reviewee"
    ? and(eq(reviewsTable.revieweeId, userId!), eq(reviewsTable.isHidden, false))
    : and(eq(reviewsTable.reviewerId, userId!), eq(reviewsTable.isHidden, false));

  const reviews = await db
    .select()
    .from(reviewsTable)
    .where(whereClause)
    .orderBy(desc(reviewsTable.createdAt))
    .limit(50);

  // Calculate summary
  const total = reviews.length;
  const averageRating =
    total > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / total
      : 0;

  // Distribution: count of each star level
  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const r of reviews) {
    distribution[r.rating] = (distribution[r.rating] ?? 0) + 1;
  }

  res.json({
    reviews,
    summary: {
      total,
      averageRating: Math.round(averageRating * 10) / 10,
      distribution,
    },
  });
});

export default router;
