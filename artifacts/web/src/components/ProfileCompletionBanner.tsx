import { useState, useEffect } from "react";
import { Link } from "wouter";
import { X, AlertCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { isProfileComplete, missingProfileFields } from "@/lib/profileUtils";

const DISMISSED_KEY = "profile_completion_banner_dismissed";

export function ProfileCompletionBanner() {
  const { user, profile } = useAuth();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DISMISSED_KEY) === "true";
    } catch {
      return false;
    }
  });

  if (!user || dismissed) return null;
  if (isProfileComplete(profile)) return null;

  const missing = missingProfileFields(profile);
  if (missing.length === 0) return null;

  function handleDismiss() {
    try {
      localStorage.setItem(DISMISSED_KEY, "true");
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
