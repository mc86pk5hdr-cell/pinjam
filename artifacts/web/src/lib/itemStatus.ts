import { ITEM_STATUS_LABELS, type ItemStatus } from "@workspace/shared";

/** Tailwind badge classes for each of the 8 item lifecycle statuses. */
export const ITEM_STATUS_BADGE: Record<ItemStatus, string> = {
  available: "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400",
  reserved: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400",
  rented_out: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-400",
  due_soon: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-500",
  overdue: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400",
  return_pending: "bg-purple-100 text-purple-700 dark:bg-purple-500/15 dark:text-purple-400",
  unavailable: "bg-gray-100 text-gray-600 dark:bg-gray-500/15 dark:text-gray-400",
  lost_damaged: "bg-red-200 text-red-900 dark:bg-red-900/30 dark:text-red-300",
};

export function itemStatusLabel(status: string): string {
  return ITEM_STATUS_LABELS[status as ItemStatus] ?? status;
}

export function itemStatusBadge(status: string): string {
  return (
    ITEM_STATUS_BADGE[status as ItemStatus] ??
    "bg-muted text-muted-foreground"
  );
}
