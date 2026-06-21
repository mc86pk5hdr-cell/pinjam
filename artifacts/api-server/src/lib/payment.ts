import { eq } from "drizzle-orm";
import { db, bookingsTable, paymentsTable, listingsTable } from "@workspace/db";

type Booking = typeof bookingsTable.$inferSelect;

/**
 * When true (the default) payments are mocked: no card details, no gateway
 * round-trip, no verification. Set PAYMENTS_MOCK=false to require the real
 * gateway path (CyberSource / Baiduri).
 */
export const PAYMENTS_MOCK = (process.env.PAYMENTS_MOCK ?? "true") !== "false";

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export interface ProcessPaymentResult {
  paymentId: string;
  bookingId: string;
  status: string;
  amount: string;
}

/**
 * Single entry point for charging a booking. All payment logic flows through
 * here so the gateway can be swapped in one place.
 *
 * TODO: replace mock with CyberSource (Baiduri) gateway — when PAYMENTS_MOCK is
 * false, integrate the real hosted-checkout / server-to-server flow here instead
 * of throwing.
 */
export async function processPayment(
  booking: Booking
): Promise<ProcessPaymentResult> {
  if (!PAYMENTS_MOCK) {
    throw new Error(
      "Real payment gateway is not configured. Set PAYMENTS_MOCK=true to use mock payments."
    );
  }

  const paymentId = generateId();
  const now = new Date();

  // Record a successful mock payment. merchantReference/transactionUuid are
  // NOT NULL in the schema, so supply mock placeholders.
  await db.insert(paymentsTable).values({
    id: paymentId,
    bookingId: booking.id,
    merchantReference: `MOCK-${booking.id}`,
    transactionUuid: `MOCK-${paymentId}`,
    amount: String(booking.totalAmount),
    currency: booking.currency,
    method: "mock",
    status: "paid",
    paidAt: now,
  });

  // Mark the booking paid/active.
  await db
    .update(bookingsTable)
    .set({ status: "confirmed", paymentReference: paymentId })
    .where(eq(bookingsTable.id, booking.id));

  // Move the item into the rental lifecycle (precise phase derived at read-time).
  await db
    .update(listingsTable)
    .set({ status: "reserved" })
    .where(eq(listingsTable.id, booking.listingId));

  return {
    paymentId,
    bookingId: booking.id,
    status: "paid",
    amount: String(booking.totalAmount),
  };
}
