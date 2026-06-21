import { useEffect, useState } from "react";
import {
  RENTAL_GRACE_DAYS,
  RENTAL_DUE_SOON_DAYS,
  RENTAL_LATE_FEE_RATE,
} from "@workspace/shared";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

interface CountdownProps {
  /** Due date (= booking end date) in ms since epoch. */
  dueDate: number;
  totalAmount: number;
  replacementValue?: number | null;
}

function formatDHM(ms: number): string {
  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function computeLateFee(
  totalAmount: number,
  dueDate: number,
  replacementValue: number | null | undefined,
  now: number
): number {
  const daysPast = Math.floor((now - dueDate) / MS_PER_DAY);
  const daysLate = Math.max(0, daysPast - RENTAL_GRACE_DAYS);
  let fee = daysLate * RENTAL_LATE_FEE_RATE * totalAmount;
  if (replacementValue != null && replacementValue > 0) {
    fee = Math.min(fee, replacementValue);
  }
  return Math.round(fee * 100) / 100;
}

export function Countdown({ dueDate, totalAmount, replacementValue }: CountdownProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  const dueSoonThreshold = dueDate - RENTAL_DUE_SOON_DAYS * MS_PER_DAY;
  const graceEnd = dueDate + RENTAL_GRACE_DAYS * MS_PER_DAY;

  // Not yet due, outside the due-soon window
  if (now < dueSoonThreshold) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
        ⏳ {formatDHM(dueDate - now)} until due
      </span>
    );
  }

  // Due soon (within 3 days of due date)
  if (now < dueDate) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-500">
        ⏰ Due Soon — {formatDHM(dueDate - now)} until due
      </span>
    );
  }

  // Overdue but within the grace period — no fees yet
  if (now < graceEnd) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400">
        ⚠️ Overdue — grace period: {formatDHM(graceEnd - now)} left
      </span>
    );
  }

  // Past grace — late fees accruing
  const fee = computeLateFee(totalAmount, dueDate, replacementValue, now);
  const capped =
    replacementValue != null &&
    replacementValue > 0 &&
    fee >= replacementValue;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400">
      🚨 Overdue — late fees accruing: ${fee.toFixed(2)}
      {capped ? " (max)" : ""}
    </span>
  );
}
