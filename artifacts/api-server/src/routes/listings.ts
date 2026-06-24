import { Router, type IRouter } from "express";
import { and, eq, asc, desc, ilike, or, inArray } from "drizzle-orm";
import { db, listingImagesTable, listingsTable, bookingsTable } from "@workspace/db";
import { z } from "zod";
import { fetchProfileCompleteness } from "../lib/profileCheck";
import { deriveItemStatus, computeLateFee } from "../lib/rental";

const router: IRouter = Router();

const ADMIN_EMAIL = "hambaallah@me.com";

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

async function getAuthedUserId(authHeader: string | undefined): Promise<string | null> {
  const u = await getAuthedUser(authHeader);
  return u?.id ?? null;
}

async function getAuthedUser(
  authHeader: string | undefined
): Promise<{ id: string; email: string | null } | null> {
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7);
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return null;
  try {
    const r = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: supabaseKey },
    });
    if (!r.ok) return null;
    const u = (await r.json()) as { id?: string; email?: string };
    if (!u.id) return null;
    return { id: u.id, email: u.email ?? null };
  } catch {
    return null;
  }
}

type ListingRow = typeof listingsTable.$inferSelect;
type ImageRow = typeof listingImagesTable.$inferSelect;
type BookingRow = typeof bookingsTable.$inferSelect;

interface ActiveBookingSummary {
  id: string;
  renterId: string;
  startDate: number;
  endDate: number;
  totalAmount: number;
  lateFee: number;
}

/**
 * Fetch the active booking (paid & not yet closed) for each of the given
 * listings, keyed by listingId. Used to derive read-time item status, countdown
 * dates, and accrued late fees.
 */
async function fetchActiveBookings(
  listingIds: string[]
): Promise<Record<string, BookingRow>> {
  const map: Record<string, BookingRow> = {};
  if (listingIds.length === 0) return map;
  const rows = await db
    .select()
    .from(bookingsTable)
    .where(
      and(
        inArray(bookingsTable.listingId, listingIds),
        inArray(bookingsTable.status, ["confirmed", "returned"])
      )
    )
    .orderBy(desc(bookingsTable.createdAt));
  for (const b of rows) {
    if (!map[b.listingId]) map[b.listingId] = b; // most recent wins
  }
  return map;
}

function serializeListing(
  row: ListingRow,
  images: ImageRow[] = [],
  activeBooking: BookingRow | null = null
) {
  const now = new Date();
  const replacementValue =
    row.replacementValue != null ? Number(row.replacementValue) : null;

  const status = deriveItemStatus(
    row.status,
    activeBooking
      ? { startDate: activeBooking.startDate, endDate: activeBooking.endDate }
      : null,
    now
  );

  let activeBookingSummary: ActiveBookingSummary | null = null;
  if (activeBooking) {
    // Once the renter has marked the item returned, the late fee stops accruing
    // and is frozen as of returnedAt — matching the booking serializer so the
    // lister and renter views stay consistent.
    const feeAsOf =
      activeBooking.status === "returned"
        ? activeBooking.returnedAt ?? now
        : now;
    activeBookingSummary = {
      id: activeBooking.id,
      renterId: activeBooking.renterId,
      startDate: activeBooking.startDate.getTime(),
      endDate: activeBooking.endDate.getTime(),
      totalAmount: Number(activeBooking.totalAmount),
      lateFee: computeLateFee({
        totalAmount: Number(activeBooking.totalAmount),
        dueDate: activeBooking.endDate,
        replacementValue,
        now: feeAsOf,
      }),
    };
  }

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    subcategory: row.subcategory ?? undefined,
    rentalPricingType: row.rentalPricingType,
    rentalPrice: Number(row.rentalPrice),
    replacementValue,
    location: row.location,
    latitude: row.latitude != null ? Number(row.latitude) : null,
    longitude: row.longitude != null ? Number(row.longitude) : null,
    imageColor: row.imageColor,
    ownerId: row.ownerId,
    ownerName: row.ownerName,
    status,
    moderationStatus: row.moderationStatus,
    rejectionReason: row.rejectionReason ?? null,
    rating: Number(row.rating),
    reviewCount: Number(row.reviewCount),
    createdAt: row.createdAt.getTime(),
    images,
    activeBooking: activeBookingSummary,
  };
}

// ─── Listings CRUD ─────────────────────────────────────────────────────────

const CreateListingBody = z.object({
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(2000),
  category: z.string().min(1),
  subcategory: z.string().optional(),
  rentalPricingType: z.enum(["daily", "weekly", "monthly"]),
  rentalPrice: z.number().positive(),
  location: z.string().min(1),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  imageColor: z.string().default("#6366F1"),
  ownerName: z.string().min(1),
  replacementValue: z.number().positive().nullable().optional(),
});

// GET /api/listings — list all listings (with optional ?category= and ?q= filters)
router.get("/listings", async (req, res): Promise<void> => {
  const { category, q } = req.query as { category?: string; q?: string };

  const rows = await db
    .select()
    .from(listingsTable)
    .where(
      and(
        eq(listingsTable.isDeleted, false),
        eq(listingsTable.moderationStatus, "approved"),
        category ? eq(listingsTable.category, category) : undefined,
        q ? ilike(listingsTable.title, `%${q}%`) : undefined
      )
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

  const activeBookings = await fetchActiveBookings(listingIds);
  res.json({
    listings: rows.map((r) =>
      serializeListing(r, imageMap[r.id] ?? [], activeBookings[r.id] ?? null)
    ),
  });
});

// GET /api/listings/mine — all of the caller's own listings (any moderation status)
// NOTE: must be registered BEFORE "/listings/:id" so "mine" isn't matched as an id.
router.get("/listings/mine", async (req, res): Promise<void> => {
  const authedUserId = await getAuthedUserId(req.headers.authorization);
  if (!authedUserId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const rows = await db
    .select()
    .from(listingsTable)
    .where(and(eq(listingsTable.ownerId, authedUserId), eq(listingsTable.isDeleted, false)))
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

  const activeBookings = await fetchActiveBookings(listingIds);
  res.json({
    listings: rows.map((r) =>
      serializeListing(r, imageMap[r.id] ?? [], activeBookings[r.id] ?? null)
    ),
  });
});

router.get("/listings/:id", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const [row] = await db
    .select()
    .from(listingsTable)
    .where(and(eq(listingsTable.id, id), eq(listingsTable.isDeleted, false)));

  if (!row) {
    res.status(404).json({ error: "Listing not found" });
    return;
  }

  // Pending/rejected listings are only visible to their owner or an admin
  if (row.moderationStatus !== "approved") {
    const viewer = await getAuthedUser(req.headers.authorization);
    const isOwner = viewer?.id === row.ownerId;
    const isAdmin = !!viewer?.email && viewer.email.toLowerCase() === ADMIN_EMAIL;
    if (!isOwner && !isAdmin) {
      res.status(404).json({ error: "Listing not found" });
      return;
    }
  }

  const images = await db
    .select()
    .from(listingImagesTable)
    .where(eq(listingImagesTable.listingId, id))
    .orderBy(asc(listingImagesTable.sortOrder));

  const activeBookings = await fetchActiveBookings([id]);
  res.json({ listing: serializeListing(row, images, activeBookings[id] ?? null) });
});

// POST /api/listings — create a listing (requires auth; ownerId derived from token)
router.post("/listings", async (req, res): Promise<void> => {
  const authedUserId = await getAuthedUserId(req.headers.authorization);
  if (!authedUserId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const token = req.headers.authorization!.slice(7);
  const profileCheck = await fetchProfileCompleteness(authedUserId, token);
  if (!profileCheck.complete) {
    res.status(400).json({
      error: "Your profile is incomplete. Please fill in all required fields before creating a listing.",
      missingFields: profileCheck.missing,
    });
    return;
  }

  const parsed = CreateListingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const d = parsed.data;
  const id = generateId();

  const [inserted] = await db
    .insert(listingsTable)
    .values({
      id,
      title: d.title,
      description: d.description,
      category: d.category,
      subcategory: d.subcategory ?? null,
      rentalPricingType: d.rentalPricingType,
      rentalPrice: String(d.rentalPrice),
      location: d.location,
      latitude: d.latitude != null ? String(d.latitude) : null,
      longitude: d.longitude != null ? String(d.longitude) : null,
      imageColor: d.imageColor,
      ownerId: authedUserId,
      ownerName: d.ownerName,
      status: "available",
      replacementValue:
        d.replacementValue != null ? String(d.replacementValue) : null,
      moderationStatus: "pending",
      rejectionReason: null,
    })
    .returning();

  req.log.info({ id }, "Listing created (pending review)");
  res.status(201).json({ listing: serializeListing(inserted) });
});

// PATCH /api/listings/:id — update a listing (owner only); editing resets moderation to pending
const UpdateListingBody = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().min(1).max(2000).optional(),
  category: z.string().min(1).optional(),
  subcategory: z.string().nullable().optional(),
  rentalPricingType: z.enum(["daily", "weekly", "monthly"]).optional(),
  rentalPrice: z.number().positive().optional(),
  location: z.string().min(1).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  replacementValue: z.number().positive().nullable().optional(),
});

router.patch("/listings/:id", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const authedUserId = await getAuthedUserId(req.headers.authorization);
  if (!authedUserId) {
    res.status(401).json({ error: "Unauthorized" });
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
  if (row.ownerId !== authedUserId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const parsed = UpdateListingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const d = parsed.data;
  const updates: Partial<typeof listingsTable.$inferInsert> = {};
  if (d.title !== undefined) updates.title = d.title;
  if (d.description !== undefined) updates.description = d.description;
  if (d.category !== undefined) updates.category = d.category;
  if (d.subcategory !== undefined) updates.subcategory = d.subcategory;
  if (d.rentalPricingType !== undefined) updates.rentalPricingType = d.rentalPricingType;
  if (d.rentalPrice !== undefined) updates.rentalPrice = String(d.rentalPrice);
  if (d.location !== undefined) updates.location = d.location;
  if (d.latitude !== undefined)
    updates.latitude = d.latitude != null ? String(d.latitude) : null;
  if (d.longitude !== undefined)
    updates.longitude = d.longitude != null ? String(d.longitude) : null;
  if (d.replacementValue !== undefined)
    updates.replacementValue =
      d.replacementValue != null ? String(d.replacementValue) : null;

  // Any edit sends the listing back into the review queue
  updates.moderationStatus = "pending";
  updates.rejectionReason = null;

  const [updated] = await db
    .update(listingsTable)
    .set(updates)
    .where(eq(listingsTable.id, id))
    .returning();

  const images = await db
    .select()
    .from(listingImagesTable)
    .where(eq(listingImagesTable.listingId, id))
    .orderBy(asc(listingImagesTable.sortOrder));

  req.log.info({ id }, "Listing updated (re-queued for review)");
  res.json({ listing: serializeListing(updated, images) });
});

// PATCH /api/listings/:id/status — lister manual lifecycle control (owner only).
// Allows marking an item unavailable / lost_damaged, or restoring it to available.
// Does NOT touch moderation status. Rental-phase statuses are date-derived, not set here.
const ManualStatusBody = z.object({
  status: z.enum(["available", "unavailable", "lost_damaged"]),
});

router.patch("/listings/:id/status", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const authedUserId = await getAuthedUserId(req.headers.authorization);
  if (!authedUserId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = ManualStatusBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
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
  if (row.ownerId !== authedUserId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  // Don't let manual controls clobber an active rental.
  const activeBookings = await fetchActiveBookings([id]);
  if (activeBookings[id]) {
    res.status(409).json({
      error: "Cannot change availability while the item has an active rental.",
    });
    return;
  }

  const [updated] = await db
    .update(listingsTable)
    .set({ status: parsed.data.status })
    .where(eq(listingsTable.id, id))
    .returning();

  const images = await db
    .select()
    .from(listingImagesTable)
    .where(eq(listingImagesTable.listingId, id))
    .orderBy(asc(listingImagesTable.sortOrder));

  req.log.info({ id, status: parsed.data.status }, "Listing status set manually");
  res.json({ listing: serializeListing(updated, images) });
});

// DELETE /api/listings/:id — soft-delete (requires auth; only owner may delete)
router.delete("/listings/:id", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const authedUserId = await getAuthedUserId(req.headers.authorization);
  if (!authedUserId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const [row] = await db
    .select({ ownerId: listingsTable.ownerId })
    .from(listingsTable)
    .where(and(eq(listingsTable.id, id), eq(listingsTable.isDeleted, false)));

  if (!row) {
    res.status(404).json({ error: "Listing not found" });
    return;
  }

  if (row.ownerId !== authedUserId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  await db
    .update(listingsTable)
    .set({ isDeleted: true })
    .where(eq(listingsTable.id, id));

  await db
    .delete(listingImagesTable)
    .where(eq(listingImagesTable.listingId, id));

  req.log.info({ id }, "Listing deleted");
  res.status(204).end();
});

// ─── Listing Images ─────────────────────────────────────────────────────────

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

// POST /api/listings/:id/images — persist image associations for a listing (owner only)
router.post("/listings/:id/images", async (req, res): Promise<void> => {
  const listingId =
    Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const authedUserId = await getAuthedUserId(req.headers.authorization);
  if (!authedUserId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const [row] = await db
    .select({ ownerId: listingsTable.ownerId })
    .from(listingsTable)
    .where(and(eq(listingsTable.id, listingId), eq(listingsTable.isDeleted, false)));

  if (!row) {
    res.status(404).json({ error: "Listing not found" });
    return;
  }

  if (row.ownerId !== authedUserId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const parsed = SaveListingImagesBody.safeParse({
    listingId,
    images: req.body.images,
  });
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  await db
    .delete(listingImagesTable)
    .where(eq(listingImagesTable.listingId, listingId));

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

  const [row] = await db
    .select({
      ownerId: listingsTable.ownerId,
      moderationStatus: listingsTable.moderationStatus,
      isDeleted: listingsTable.isDeleted,
    })
    .from(listingsTable)
    .where(eq(listingsTable.id, listingId));

  if (!row || row.isDeleted) {
    res.status(404).json({ error: "Listing not found" });
    return;
  }

  // Pending/rejected listing images are only visible to their owner or an admin
  if (row.moderationStatus !== "approved") {
    const viewer = await getAuthedUser(req.headers.authorization);
    const isOwner = viewer?.id === row.ownerId;
    const isAdmin = !!viewer?.email && viewer.email.toLowerCase() === ADMIN_EMAIL;
    if (!isOwner && !isAdmin) {
      res.status(404).json({ error: "Listing not found" });
      return;
    }
  }

  const images = await db
    .select()
    .from(listingImagesTable)
    .where(eq(listingImagesTable.listingId, listingId))
    .orderBy(asc(listingImagesTable.isCover), asc(listingImagesTable.sortOrder));

  res.json({ images });
});

// DELETE /api/listings/:id/images — remove all image records for a listing (owner only)
router.delete("/listings/:id/images", async (req, res): Promise<void> => {
  const listingId =
    Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const authedUserId = await getAuthedUserId(req.headers.authorization);
  if (!authedUserId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const [row] = await db
    .select({ ownerId: listingsTable.ownerId })
    .from(listingsTable)
    .where(eq(listingsTable.id, listingId));

  if (row && row.ownerId !== authedUserId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  await db
    .delete(listingImagesTable)
    .where(eq(listingImagesTable.listingId, listingId));

  req.log.info({ listingId }, "Listing images deleted");
  res.status(204).end();
});

export default router;
