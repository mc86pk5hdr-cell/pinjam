// NOTE: api-server does not depend on @workspace/shared (esbuild can't resolve
// it here), so these rental constants and the ItemStatus union are mirrored
// locally. Keep them in sync with lib/shared/src/types.ts.
export const RENTAL_GRACE_DAYS = 3;
export const RENTAL_DUE_SOON_DAYS = 3;
export const RENTAL_LATE_FEE_RATE = 0.1;

export type ItemStatus =
  | "available"
  | "reserved"
  | "rented_out"
  | "due_soon"
  | "overdue"
  | "return_pending"
  | "unavailable"
  | "lost_damaged";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Manual / non-date-derived statuses that are stored verbatim and never auto-changed. */
const MANUAL_STATUSES: ReadonlySet<string> = new Set([
  "available",
  "unavailable",
  "lost_damaged",
  "return_pending",
]);

export interface ActiveBookingDates {
  startDate: Date;
  /** The due date — equal to the booking's endDate. */
  endDate: Date;
}

/**
 * Derive the effective item lifecycle status at read-time.
 *
 * Manual statuses (available/unavailable/lost_damaged/return_pending) are
 * returned as-is. Otherwise the precise rental phase is computed from the
 * active booking's dates:
 *   - now < startDate                          → reserved
 *   - startDate ≤ now < (dueDate - DUE_SOON)   → rented_out
 *   - (dueDate - DUE_SOON) ≤ now < dueDate     → due_soon
 *   - now ≥ dueDate                            → overdue
 */
export function deriveItemStatus(
  storedStatus: string,
  activeBooking: ActiveBookingDates | null,
  now: Date = new Date()
): ItemStatus {
  if (MANUAL_STATUSES.has(storedStatus)) {
    return storedStatus as ItemStatus;
  }
  if (!activeBooking) {
    // No active booking but a rental-phase status was stored — fall back safely.
    return "available";
  }
  const nowMs = now.getTime();
  const startMs = activeBooking.startDate.getTime();
  const dueMs = activeBooking.endDate.getTime();
  const dueSoonMs = dueMs - RENTAL_DUE_SOON_DAYS * MS_PER_DAY;

  if (nowMs < startMs) return "reserved";
  if (nowMs >= dueMs) return "overdue";
  if (nowMs >= dueSoonMs) return "due_soon";
  return "rented_out";
}

/**
 * Compute the cumulative late fee for a booking.
 *
 * fee = max(0, floor((now - dueDate) in days) - GRACE) * RATE * totalAmount,
 * capped at the item's replacement value (when provided).
 */
export function computeLateFee(params: {
  totalAmount: number;
  dueDate: Date;
  replacementValue?: number | null;
  now?: Date;
}): number {
  const { totalAmount, dueDate, replacementValue } = params;
  const now = params.now ?? new Date();
  const daysPast = Math.floor((now.getTime() - dueDate.getTime()) / MS_PER_DAY);
  const daysLate = Math.max(0, daysPast - RENTAL_GRACE_DAYS);
  let fee = daysLate * RENTAL_LATE_FEE_RATE * totalAmount;
  if (replacementValue != null && replacementValue > 0) {
    fee = Math.min(fee, replacementValue);
  }
  return Math.round(fee * 100) / 100;
}
