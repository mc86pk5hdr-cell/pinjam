import { Router, type IRouter } from "express";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, bookingsTable, listingsTable } from "@workspace/db";
import { z } from "zod";
import { fetchProfileCompleteness } from "../lib/profileCheck";
import { deriveItemStatus, computeLateFee } from "../lib/rental";

const router: IRouter = Router();

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

type BookingRow = typeof bookingsTable.$inferSelect;

/**
 * Attach read-time computed fields to a booking: the item lifecycle status for
 * this booking and the accrued late fee. `replacementValue` caps the late fee.
 */
function serializeBooking(b: BookingRow, replacementValue: number | null) {
  const now = new Date();
  let itemStatus: string | null = null;
  let lateFee = Number(b.lateFee);

  if (b.status === "confirmed") {
    itemStatus = deriveItemStatus(
      "reserved",
      { startDate: b.startDate, endDate: b.endDate },
      now
    );
    lateFee = computeLateFee({
      totalAmount: Number(b.totalAmount),
      dueDate: b.endDate,
      replacementValue,
      now,
    });
  } else if (b.status === "returned") {
    itemStatus = "return_pending";
    lateFee = computeLateFee({
      totalAmount: Number(b.totalAmount),
      dueDate: b.endDate,
      replacementValue,
      now: b.returnedAt ?? now,
    });
  } else if (b.status === "closed") {
    itemStatus = "available";
  }

  return {
    ...b,
    lateFee,
    itemStatus,
    replacementValue,
  };
}

async function replacementValueMap(
  listingIds: string[]
): Promise<Record<string, number | null>> {
  const map: Record<string, number | null> = {};
  if (listingIds.length === 0) return map;
  const rows = await db
    .select({
      id: listingsTable.id,
      replacementValue: listingsTable.replacementValue,
    })
    .from(listingsTable)
    .where(inArray(listingsTable.id, listingIds));
  for (const r of rows) {
    map[r.id] = r.replacementValue != null ? Number(r.replacementValue) : null;
  }
  return map;
}

const CreateBookingBody = z.object({
  listingId: z.string().min(1),
  listingTitle: z.string().min(1),
  renterId: z.string().min(1),
  ownerId: z.string().min(1),
  startDate: z.string(),
  endDate: z.string(),
  days: z.number().int().positive(),
  pricePerDay: z.number().positive(),
  totalAmount: z.number().positive(),
  currency: z.string().default("USD"),
});

async function getAuthedUserId(authHeader: string | undefined): Promise<string | null> {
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
    const u = await r.json() as { id?: string };
    return u.id ?? null;
  } catch {
    return null;
  }
}

router.get("/bookings", async (req, res): Promise<void> => {
  const renterId =
    typeof req.query.renterId === "string" ? req.query.renterId : null;

  if (!renterId) {
    res.status(400).json({ error: "renterId query parameter is required" });
    return;
  }

  const authedUserId = await getAuthedUserId(req.headers.authorization);
  if (!authedUserId || authedUserId !== renterId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const bookings = await db
    .select()
    .from(bookingsTable)
    .where(eq(bookingsTable.renterId, renterId))
    .orderBy(desc(bookingsTable.createdAt));

  const rvMap = await replacementValueMap(bookings.map((b) => b.listingId));
  res.json({
    bookings: bookings.map((b) => serializeBooking(b, rvMap[b.listingId] ?? null)),
  });
});

router.post("/bookings", async (req, res): Promise<void> => {
  const parsed = CreateBookingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const authedUserId = await getAuthedUserId(req.headers.authorization);
  if (!authedUserId || authedUserId !== parsed.data.renterId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const token = req.headers.authorization!.slice(7);
  const profileCheck = await fetchProfileCompleteness(authedUserId, token);
  if (!profileCheck.complete) {
    res.status(400).json({
      error: "Your profile is incomplete. Please fill in all required fields before booking.",
      missingFields: profileCheck.missing,
    });
    return;
  }

  const {
    listingId,
    listingTitle,
    renterId,
    ownerId,
    startDate,
    endDate,
    days,
    pricePerDay,
    totalAmount,
    currency,
  } = parsed.data;

  const startTs = new Date(startDate);
  const endTs = new Date(endDate);

  if (isNaN(startTs.getTime()) || isNaN(endTs.getTime())) {
    res.status(400).json({ error: "Invalid startDate or endDate" });
    return;
  }

  if (endTs <= startTs) {
    res.status(400).json({ error: "endDate must be after startDate" });
    return;
  }

  // Enforce listing eligibility: it must exist, be approved, not deleted, and not
  // in a non-bookable lifecycle state (manually unavailable / lost_damaged, or
  // awaiting return verification).
  const [listing] = await db
    .select({
      id: listingsTable.id,
      status: listingsTable.status,
      moderationStatus: listingsTable.moderationStatus,
      isDeleted: listingsTable.isDeleted,
      ownerId: listingsTable.ownerId,
    })
    .from(listingsTable)
    .where(eq(listingsTable.id, listingId));

  if (!listing || listing.isDeleted) {
    res.status(404).json({ error: "Listing not found" });
    return;
  }
  if (listing.moderationStatus !== "approved") {
    res.status(409).json({ error: "This listing is not available for booking." });
    return;
  }
  if (listing.ownerId === authedUserId) {
    res.status(400).json({ error: "You cannot book your own listing." });
    return;
  }
  if (
    listing.status === "unavailable" ||
    listing.status === "lost_damaged" ||
    listing.status === "return_pending"
  ) {
    res.status(409).json({ error: "This listing is not available for booking." });
    return;
  }

  // Prevent double-booking: check for confirmed bookings that overlap these dates
  const conflicts = await db
    .select({ id: bookingsTable.id })
    .from(bookingsTable)
    .where(
      and(
        eq(bookingsTable.listingId, listingId),
        eq(bookingsTable.status, "confirmed"),
        sql`${bookingsTable.startDate} < ${endTs.toISOString()}::timestamptz
            AND ${bookingsTable.endDate} > ${startTs.toISOString()}::timestamptz`
      )
    );

  if (conflicts.length > 0) {
    res.status(409).json({
      error: "This listing is already booked for the selected dates.",
    });
    return;
  }

  // Booking expires in 30 minutes if payment not completed
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

  const [booking] = await db
    .insert(bookingsTable)
    .values({
      id: generateId(),
      listingId,
      listingTitle,
      renterId,
      ownerId,
      startDate: startTs,
      endDate: endTs,
      days,
      pricePerDay: pricePerDay.toFixed(2),
      totalAmount: totalAmount.toFixed(2),
      currency,
      status: "pending_payment",
      expiresAt,
    })
    .returning();

  req.log.info({ bookingId: booking.id, listingId, renterId }, "Booking created");
  res.status(201).json(booking);
});

router.get("/bookings/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const authedUserId = await getAuthedUserId(req.headers.authorization);
  if (!authedUserId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [booking] = await db
    .select()
    .from(bookingsTable)
    .where(eq(bookingsTable.id, raw));

  if (!booking) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }

  // Only the renter or the listing owner may view this booking.
  if (booking.renterId !== authedUserId && booking.ownerId !== authedUserId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  // Auto-expire overdue pending bookings
  if (
    booking.status === "pending_payment" &&
    new Date() > new Date(booking.expiresAt)
  ) {
    const [updated] = await db
      .update(bookingsTable)
      .set({ status: "expired" })
      .where(eq(bookingsTable.id, raw))
      .returning();
    const rv = await replacementValueMap([updated.listingId]);
    res.json(serializeBooking(updated, rv[updated.listingId] ?? null));
    return;
  }

  const rv = await replacementValueMap([booking.listingId]);
  res.json(serializeBooking(booking, rv[booking.listingId] ?? null));
});

// ─── POST /bookings/:id/return ────────────────────────────────────────────────
// Renter marks the item as returned → item enters Return Pending Verification.

router.post("/bookings/:id/return", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const authedUserId = await getAuthedUserId(req.headers.authorization);
  if (!authedUserId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [booking] = await db
    .select()
    .from(bookingsTable)
    .where(eq(bookingsTable.id, id));

  if (!booking) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }
  if (booking.renterId !== authedUserId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  if (booking.status !== "confirmed") {
    res
      .status(409)
      .json({ error: `Booking cannot be returned (status: ${booking.status})` });
    return;
  }

  const now = new Date();
  const [updated] = await db
    .update(bookingsTable)
    .set({ status: "returned", returnedAt: now })
    .where(eq(bookingsTable.id, id))
    .returning();

  await db
    .update(listingsTable)
    .set({ status: "return_pending" })
    .where(eq(listingsTable.id, booking.listingId));

  req.log.info({ bookingId: id }, "Renter marked booking returned");
  const rv = await replacementValueMap([updated.listingId]);
  res.json(serializeBooking(updated, rv[updated.listingId] ?? null));
});

// ─── POST /bookings/:id/confirm-return ────────────────────────────────────────
// Lister verifies the return → item back to Available, booking closed, late fee finalized.

router.post("/bookings/:id/confirm-return", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const authedUserId = await getAuthedUserId(req.headers.authorization);
  if (!authedUserId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [booking] = await db
    .select()
    .from(bookingsTable)
    .where(eq(bookingsTable.id, id));

  if (!booking) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }
  if (booking.ownerId !== authedUserId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  if (booking.status !== "returned") {
    res.status(409).json({
      error: `Booking cannot be verified (status: ${booking.status})`,
    });
    return;
  }

  const [listing] = await db
    .select({ replacementValue: listingsTable.replacementValue })
    .from(listingsTable)
    .where(eq(listingsTable.id, booking.listingId));
  const replacementValue =
    listing?.replacementValue != null ? Number(listing.replacementValue) : null;

  // Finalize the late fee as of when the renter physically returned the item.
  const finalLateFee = computeLateFee({
    totalAmount: Number(booking.totalAmount),
    dueDate: booking.endDate,
    replacementValue,
    now: booking.returnedAt ?? new Date(),
  });

  const now = new Date();
  const [updated] = await db
    .update(bookingsTable)
    .set({ status: "closed", closedAt: now, lateFee: finalLateFee.toFixed(2) })
    .where(eq(bookingsTable.id, id))
    .returning();

  await db
    .update(listingsTable)
    .set({ status: "available" })
    .where(eq(listingsTable.id, booking.listingId));

  req.log.info({ bookingId: id, finalLateFee }, "Lister confirmed return");
  res.json(serializeBooking(updated, replacementValue));
});

export default router;
