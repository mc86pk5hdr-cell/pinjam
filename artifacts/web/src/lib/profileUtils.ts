import type { Profile } from "@/context/AuthContext";

const REQUIRED_FIELDS: { key: keyof Profile; label: string }[] = [
  { key: "full_name", label: "Full name" },
  { key: "phone_number", label: "Phone number" },
  { key: "address", label: "Street address" },
  { key: "city", label: "City" },
  { key: "state", label: "State / Province" },
  { key: "postal_code", label: "Postal code" },
  { key: "country", label: "Country" },
];

export function isProfileComplete(profile: Profile | null): boolean {
  if (!profile) return false;
  return REQUIRED_FIELDS.every((f) => {
    const v = profile[f.key];
    return typeof v === "string" && v.trim().length > 0;
  });
}

export function missingProfileFields(profile: Profile | null): string[] {
  if (!profile) return REQUIRED_FIELDS.map((f) => f.label);
  return REQUIRED_FIELDS.filter((f) => {
    const v = profile[f.key];
    return !(typeof v === "string" && v.trim().length > 0);
  }).map((f) => f.label);
}
