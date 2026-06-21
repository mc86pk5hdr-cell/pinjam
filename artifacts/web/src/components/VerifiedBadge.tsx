import { BadgeCheck } from "lucide-react";

interface VerifiedBadgeProps {
  /** Show the "Verified" text label next to the icon. */
  showLabel?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function VerifiedBadge({ showLabel = false, size = "sm", className = "" }: VerifiedBadgeProps) {
  const dim = size === "md" ? "w-5 h-5" : "w-4 h-4";
  return (
    <span
      className={`inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 ${className}`}
      title="Verified user"
    >
      <BadgeCheck className={`${dim} fill-blue-500 text-white dark:fill-blue-400 dark:text-background`} />
      {showLabel && <span className="text-xs font-medium">Verified</span>}
    </span>
  );
}
