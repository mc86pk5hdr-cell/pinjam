import { Router, type IRouter } from "express";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, bookingsTable } from "@workspace/db";
import { z } from "zod";
import { fetchProfileCompleteness } from "../lib/profileCheck";

const router: IRouter = Router();

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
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

  res.json({ bookings });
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

  const [booking] = await db
    .select()
    .from(bookingsTable)
    .where(eq(bookingsTable.id, raw));

  if (!booking) {
    res.status(404).json({ error: "Booking not found" });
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
    res.json(updated);
    return;
  }

  res.json(booking);
});

export default router;
