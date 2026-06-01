import type { Profile } from "@/context/AuthContext";

export function isProfileComplete(profile: Profile | null): boolean {
  if (!profile) return false;
  return !!(
    profile.full_name?.trim() &&
    profile.phone_number?.trim() &&
    profile.address?.trim() &&
    profile.city?.trim() &&
    profile.state?.trim() &&
    profile.postal_code?.trim() &&
    profile.country?.trim()
  );
}
