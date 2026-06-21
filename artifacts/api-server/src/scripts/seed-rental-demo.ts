/**
 * Demo seed for the rental lifecycle + mock payments feature.
 *
 * Creates one listing owned by DEMO_OWNER_ID and a set of bookings (rented by
 * DEMO_RENTER_ID) that exercise every item lifecycle state, including the two
 * acceptance-criteria late-fee cases:
 *   - $100 total, 5 days late  → $20 accrued late fee
 *   - same booking with a $15 replacement value → late fee capped at $15
 *
 * Both user ids MUST be real Supabase auth user ids that exist in your project,
 * otherwise the rows will be orphaned. Run it like:
 *
 *   DEMO_OWNER_ID=<owner-uuid> DEMO_RENTER_ID=<renter-uuid> \
 *     pnpm --filter @workspace/api-server exec tsx src/scripts/seed-rental-demo.ts
 *
 * It is idempotent-ish: it removes any previously seeded demo rows (ids prefixed
 * with "demo-") before inserting fresh ones.
 */
import { db, listingsTable, bookingsTable } from "@workspace/db";
import { like } from "drizzle-orm";

const OWNER_ID = process.env.DEMO_OWNER_ID;
const RENTER_ID = process.env.DEMO_RENTER_ID;

const DAY = 24 * 60 * 60 * 1000;
const day = (n: number) => new Date(Date.now() + n * DAY);

async function main() {
  if (!OWNER_ID || !RENTER_ID) {
    console.error(
      "Set DEMO_OWNER_ID and DEMO_RENTER_ID (real Supabase auth user ids) before running."
    );
    process.exit(1);
  }

  // Clean previous demo rows.
  await db.delete(bookingsTable).where(like(bookingsTable.id, "demo-%"));
  await db.delete(listingsTable).where(like(listingsTable.id, "demo-%"));

  const listingId = "demo-listing-1";
  await db.insert(listingsTable).values({
    id: listingId,
    title: "Demo Drill — Rental Lifecycle",
    description: "Seeded listing used to demonstrate every rental lifecycle state.",
    category: "tools",
    rentalPricingType: "daily",
    rentalPrice: "20",
    replacementValue: "150",
    location: "Bandar Seri Begawan",
    imageColor: "#6366F1",
    ownerId: OWNER_ID,
    ownerName: "Demo Owner",
    status: "available",
    moderationStatus: "approved",
  } as typeof listingsTable.$inferInsert);

  const base = {
    listingId,
    listingTitle: "Demo Drill — Rental Lifecycle",
    renterId: RENTER_ID,
    ownerId: OWNER_ID,
    days: 7,
    pricePerDay: "20",
    rentalPricingType: "daily",
    currency: "USD",
    expiresAt: day(1),
  };

  type Insert = typeof bookingsTable.$inferInsert;
  const bookings: Insert[] = [
    // pending_payment → renter can Make Payment
    {
      ...base,
      id: "demo-bk-pending",
      startDate: day(1),
      endDate: day(8),
      totalAmount: "140",
      status: "pending_payment",
      expiresAt: day(1),
    },
    // reserved (paid, starts in the future)
    {
      ...base,
      id: "demo-bk-reserved",
      startDate: day(2),
      endDate: day(9),
      totalAmount: "140",
      status: "confirmed",
    },
    // rented_out (in progress, far from due)
    {
      ...base,
      id: "demo-bk-rented",
      startDate: day(-2),
      endDate: day(10),
      totalAmount: "140",
      status: "confirmed",
    },
    // due_soon (within 3 days of due date)
    {
      ...base,
      id: "demo-bk-duesoon",
      startDate: day(-5),
      endDate: day(2),
      totalAmount: "140",
      status: "confirmed",
    },
    // overdue within grace (1 day late) — no fee yet
    {
      ...base,
      id: "demo-bk-overdue-grace",
      startDate: day(-8),
      endDate: day(-1),
      totalAmount: "140",
      status: "confirmed",
    },
    // overdue past grace: $100 total, 5 days late → $20 late fee (cap 150 not hit)
    {
      ...base,
      id: "demo-bk-late-20",
      startDate: day(-12),
      endDate: day(-5),
      totalAmount: "100",
      status: "confirmed",
    },
    // return_pending (renter marked returned, awaiting lister verify)
    {
      ...base,
      id: "demo-bk-returnpending",
      startDate: day(-7),
      endDate: day(-1),
      totalAmount: "140",
      status: "returned",
      returnedAt: day(0),
    },
    // closed (lister verified, finalized)
    {
      ...base,
      id: "demo-bk-closed",
      startDate: day(-20),
      endDate: day(-13),
      totalAmount: "140",
      status: "closed",
      returnedAt: day(-12),
      closedAt: day(-12),
      lateFee: "0",
    },
  ];

  await db.insert(bookingsTable).values(bookings);

  // A second listing with a low replacement value to demonstrate the cap:
  // $100 total, 5 days late would be $20, but capped at $15.
  const cappedListingId = "demo-listing-cap";
  await db.insert(listingsTable).values({
    id: cappedListingId,
    title: "Demo Umbrella — Late-Fee Cap",
    description: "Replacement value $15 so late fees are capped at $15.",
    category: "others",
    rentalPricingType: "daily",
    rentalPrice: "20",
    replacementValue: "15",
    location: "Bandar Seri Begawan",
    imageColor: "#F59E0B",
    ownerId: OWNER_ID,
    ownerName: "Demo Owner",
    status: "available",
    moderationStatus: "approved",
  } as typeof listingsTable.$inferInsert);

  await db.insert(bookingsTable).values({
    ...base,
    id: "demo-bk-late-cap",
    listingId: cappedListingId,
    listingTitle: "Demo Umbrella — Late-Fee Cap",
    startDate: day(-12),
    endDate: day(-5),
    totalAmount: "100",
    status: "confirmed",
  } as typeof bookingsTable.$inferInsert);

  console.log("Seeded demo listings + bookings:");
  console.log("  Owner:", OWNER_ID);
  console.log("  Renter:", RENTER_ID);
  console.log(`  ${bookings.length + 1} bookings across all lifecycle states.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
