import { Router, type IRouter, type Request, type Response } from "express";
import { and, asc, eq, or } from "drizzle-orm";
import { db, listingImagesTable, listingsTable, notificationsTable } from "@workspace/db";
import { z } from "zod";
import { getAuthedUser, isAdminUser } from "../lib/auth";

const router: IRouter = Router();

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

type ListingRow = typeof listingsTable.$inferSelect;
type ImageRow = typeof listingImagesTable.$inferSelect;

function serializeListing(row: ListingRow, images: ImageRow[] = []) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    subcategory: row.subcategory ?? undefined,
    rentalPricingType: row.rentalPricingType,
    rentalPrice: Number(row.rentalPrice),
    location: row.location,
    imageColor: row.imageColor,
    ownerId: row.ownerId,
    ownerName: row.ownerName,
    status: row.status,
    moderationStatus: row.moderationStatus,
    rejectionReason: row.rejectionReason ?? null,
    rating: Number(row.rating),
    reviewCount: Number(row.reviewCount),
    createdAt: row.createdAt.getTime(),
    images,
  };
}

async function requireAdmin(req: Request, res: Response): Promise<boolean> {
  const user = await getAuthedUser(req.headers.authorization);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  if (!isAdminUser(user)) {
    res.status(403).json({ error: "Forbidden" });
    return false;
  }
  return true;
}

// GET /api/admin/listings?status=pending|approved|rejected
router.get("/admin/listings", async (req, res): Promise<void> => {
  if (!(await requireAdmin(req, res))) return;

  const statusParam = (Array.isArray(req.query.status) ? req.query.status[0] : req.query.status) as
    | string
    | undefined;
  const status = ["pending", "approved", "rejected"].includes(statusParam ?? "")
    ? (statusParam as string)
    : "pending";

  const rows = await db
    .select()
    .from(listingsTable)
    .where(
      and(eq(listingsTable.isDeleted, false), eq(listingsTable.moderationStatus, status))
    )
    .orderBy(asc(listingsTable.createdAt));

  const listingIds = rows.map((r) => r.id);
  const imageMap: Record<string, ImageRow[]> = {};

  if (listingIds.length > 0) {
    const images = await db
      .select()
      .from(listingImagesTable)
      .where(or(...listingIds.map((id) => eq(listingImagesTable.listingId, id))))
      .orderBy(asc(listingImagesTable.sortOrder));

    for (const img of images) {
      if (!imageMap[img.listingId]) imageMap[img.listingId] = [];
      imageMap[img.listingId].push(img);
    }
  }

  res.json({ listings: rows.map((r) => serializeListing(r, imageMap[r.id] ?? [])) });
});

async function notify(
  userId: string,
  type: string,
  title: string,
  body: string,
  listingId: string
): Promise<void> {
  await db.insert(notificationsTable).values({
    id: generateId(),
    userId,
    type,
    title,
    body,
    listingId,
  });
}

// POST /api/admin/listings/:id/approve
router.post("/admin/listings/:id/approve", async (req, res): Promise<void> => {
  if (!(await requireAdmin(req, res))) return;
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const [row] = await db
    .select()
    .from(listingsTable)
    .where(and(eq(listingsTable.id, id), eq(listingsTable.isDeleted, false)));
  if (!row) {
    res.status(404).json({ error: "Listing not found" });
    return;
  }

  const [updated] = await db
    .update(listingsTable)
    .set({ moderationStatus: "approved", rejectionReason: null })
    .where(eq(listingsTable.id, id))
    .returning();

  await notify(
    row.ownerId,
    "listing_approved",
    "Listing approved",
    `Your listing "${row.title}" has been approved and is now live!`,
    id
  );

  req.log.info({ id }, "Listing approved by admin");
  res.json({ listing: serializeListing(updated) });
});

// POST /api/admin/listings/:id/reject  { reason }
const RejectBody = z.object({ reason: z.string().min(1).max(1000) });

router.post("/admin/listings/:id/reject", async (req, res): Promise<void> => {
  if (!(await requireAdmin(req, res))) return;
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const parsed = RejectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "A rejection reason is required" });
    return;
  }

  const [row] = await db
    .select()
    .from(listingsTable)
    .where(and(eq(listingsTable.id, id), eq(listingsTable.isDeleted, false)));
  if (!row) {
    res.status(404).json({ error: "Listing not found" });
    return;
  }

  const reason = parsed.data.reason.trim();
  const [updated] = await db
    .update(listingsTable)
    .set({ moderationStatus: "rejected", rejectionReason: reason })
    .where(eq(listingsTable.id, id))
    .returning();

  await notify(
    row.ownerId,
    "listing_rejected",
    "Listing not approved",
    `Your listing "${row.title}" was not approved. Reason: ${reason}. You can edit and resubmit.`,
    id
  );

  req.log.info({ id }, "Listing rejected by admin");
  res.json({ listing: serializeListing(updated) });
});

export default router;
