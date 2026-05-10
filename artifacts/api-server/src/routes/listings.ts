import { Router, type IRouter } from "express";
import { and, eq, asc } from "drizzle-orm";
import { db, listingImagesTable } from "@workspace/db";
import { z } from "zod";

const router: IRouter = Router();

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

const SaveListingImagesBody = z.object({
  listingId: z.string().min(1),
  images: z
    .array(
      z.object({
        objectPath: z.string().min(1),
        sortOrder: z.number().int().min(0),
        isCover: z.boolean(),
      })
    )
    .min(1)
    .max(10),
});

// POST /api/listings/:id/images — persist image associations for a listing
router.post("/listings/:id/images", async (req, res): Promise<void> => {
  const listingId =
    Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const parsed = SaveListingImagesBody.safeParse({
    listingId,
    images: req.body.images,
  });
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  // Delete existing images for this listing (replace-all semantics)
  await db
    .delete(listingImagesTable)
    .where(eq(listingImagesTable.listingId, listingId));

  // Ensure exactly one cover image
  const images = parsed.data.images;
  const hasCover = images.some((img) => img.isCover);

  const rows = images.map((img, idx) => ({
    id: generateId(),
    listingId,
    objectPath: img.objectPath,
    sortOrder: img.sortOrder,
    isCover: hasCover ? img.isCover : idx === 0,
  }));

  const inserted = await db
    .insert(listingImagesTable)
    .values(rows)
    .returning();

  req.log.info({ listingId, count: inserted.length }, "Listing images saved");
  res.status(201).json({ images: inserted });
});

// GET /api/listings/:id/images — retrieve images for a listing
router.get("/listings/:id/images", async (req, res): Promise<void> => {
  const listingId =
    Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const images = await db
    .select()
    .from(listingImagesTable)
    .where(eq(listingImagesTable.listingId, listingId))
    .orderBy(
      asc(listingImagesTable.isCover),
      asc(listingImagesTable.sortOrder)
    );

  res.json({ images });
});

// DELETE /api/listings/:id/images — remove all image records for a listing
router.delete("/listings/:id/images", async (req, res): Promise<void> => {
  const listingId =
    Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  await db
    .delete(listingImagesTable)
    .where(eq(listingImagesTable.listingId, listingId));

  req.log.info({ listingId }, "Listing images deleted");
  res.status(204).end();
});

export default router;
