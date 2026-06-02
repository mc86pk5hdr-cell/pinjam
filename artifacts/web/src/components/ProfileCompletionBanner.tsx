import { useState, useEffect } from "react";
import { Link } from "wouter";
import { X, AlertCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { isProfileComplete, missingProfileFields } from "@/lib/profileUtils";

const DISMISSED_KEY_PREFIX = "profile_completion_banner_dismissed_";

export function ProfileCompletionBanner() {
  const { user, profile } = useAuth();
  const dismissedKey = user ? `${DISMISSED_KEY_PREFIX}${user.id}` : null;

  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (!dismissedKey) return false;
    try {
      return localStorage.getItem(dismissedKey) === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!dismissedKey) {
      setDismissed(false);
      return;
    }
    try {
      setDismissed(localStorage.getItem(dismissedKey) === "true");
    } catch {
      setDismissed(false);
    }
  }, [dismissedKey]);

  if (!user || dismissed) return null;
  if (isProfileComplete(profile)) return null;

  const missing = missingProfileFields(profile);
  if (missing.length === 0) return null;

  function handleDismiss() {
    if (!dismissedKey) return;
    try {
      localStorage.setItem(dismissedKey, "true");
    } catch {
      // ignore
    }
    setDismissed(true);
  }

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6 flex items-start gap-3">
      <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-amber-900">
          Complete your profile to rent or list items
        </p>
        <p className="text-sm text-amber-700 mt-0.5">
          Missing: {missing.join(", ")}
        </p>
        <Link
          href="/profile"
          className="inline-block mt-2 text-sm font-medium text-amber-800 underline underline-offset-2 hover:text-amber-900"
        >
          Go to profile →
        </Link>
      </div>
      <button
        onClick={handleDismiss}
        aria-label="Dismiss"
        className="text-amber-400 hover:text-amber-600 flex-shrink-0 transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
