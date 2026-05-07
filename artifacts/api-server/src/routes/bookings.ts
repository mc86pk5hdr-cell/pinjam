import { Router, type IRouter } from "express";
import { and, eq, sql } from "drizzle-orm";
import { db, bookingsTable } from "@workspace/db";
import { z } from "zod";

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

router.post("/bookings", async (req, res): Promise<void> => {
  const parsed = CreateBookingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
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

// PATCH /api/bookings/:id/confirm
// Called by the mobile client after a successful Cybersource payment redirect.
// Transitions booking from pending_payment → confirmed.

router.patch("/bookings/:id/confirm", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const [booking] = await db
    .select()
    .from(bookingsTable)
    .where(eq(bookingsTable.id, raw));

  if (!booking) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }

  if (booking.status === "confirmed") {
    res.json(booking); // idempotent
    return;
  }

  if (booking.status !== "pending_payment") {
    res.status(409).json({
      error: `Cannot confirm a booking with status '${booking.status}'.`,
    });
    return;
  }

  const [updated] = await db
    .update(bookingsTable)
    .set({ status: "confirmed" })
    .where(eq(bookingsTable.id, raw))
    .returning();

  req.log.info({ bookingId: raw }, "Booking confirmed");
  res.json(updated);
});

export default router;
