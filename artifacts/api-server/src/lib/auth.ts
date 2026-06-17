export const ADMIN_EMAIL = "hambaallah@me.com";

export interface AuthedUser {
  id: string;
  email: string | null;
}

export async function getAuthedUser(
  authHeader: string | undefined
): Promise<AuthedUser | null> {
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7);
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return null;
  try {
    const r = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: supabaseKey },
    });
    if (!r.ok) return null;
    const u = (await r.json()) as { id?: string; email?: string };
    if (!u.id) return null;
    return { id: u.id, email: u.email ?? null };
  } catch {
    return null;
  }
}

export function isAdminUser(user: AuthedUser | null): boolean {
  return !!user?.email && user.email.toLowerCase() === ADMIN_EMAIL;
}
