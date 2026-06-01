const REQUIRED_PROFILE_FIELDS = [
  "full_name",
  "phone_number",
  "address",
  "city",
  "state",
  "postal_code",
  "country",
] as const;

type ProfileRow = Record<string, string | null | undefined>;

export async function fetchProfileCompleteness(
  userId: string,
  token: string
): Promise<{ complete: boolean; missing: string[] }> {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return { complete: false, missing: ["profile"] };
  }

  const fields = REQUIRED_PROFILE_FIELDS.join(",");
  const url = `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=${fields}&limit=1`;

  let profile: ProfileRow | null = null;
  try {
    const r = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: supabaseKey,
        Accept: "application/json",
      },
    });
    if (r.ok) {
      const rows = (await r.json()) as ProfileRow[];
      profile = rows[0] ?? null;
    }
  } catch {
    return { complete: false, missing: ["profile"] };
  }

  if (!profile) {
    return { complete: false, missing: REQUIRED_PROFILE_FIELDS as unknown as string[] };
  }

  const missing = REQUIRED_PROFILE_FIELDS.filter((field) => {
    const v = profile![field];
    return !(typeof v === "string" && v.trim().length > 0);
  });

  return { complete: missing.length === 0, missing };
}
