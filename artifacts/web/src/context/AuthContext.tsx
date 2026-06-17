import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export interface Profile {
  id: string;
  full_name: string | null;
  username: string | null;
  email: string | null;
  phone_number: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string | null;
  profile_photo: string | null;
  bio: string | null;
  joined_date: string | null;
  average_rating: number;
  total_reviews: number;
  completed_rentals: number;
  is_verified: boolean;
  is_admin: boolean;
}

export const ADMIN_EMAIL = "hambaallah@me.com";

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  isAdmin: boolean;
  loading: boolean;
  signUp: (email: string, password: string, fullName: string) => Promise<{ needsEmailConfirmation: boolean }>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithMagicLink: (email: string, redirectPath?: string) => Promise<void>;
  signInWithGoogle: (redirectPath?: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();
    if (!error && data) {
      setProfile(data as Profile);
    }
  }, []);

  const ensureProfile = useCallback(
    async (u: User) => {
      const { data } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", u.id)
        .single();

      const emailIsAdmin = (u.email ?? "").toLowerCase() === ADMIN_EMAIL;

      if (!data) {
        const fullName =
          u.user_metadata?.full_name ??
          u.user_metadata?.name ??
          u.email?.split("@")[0] ??
          "User";
        await supabase.from("profiles").insert({
          id: u.id,
          email: u.email,
          full_name: fullName,
          joined_date: new Date().toISOString(),
          is_admin: emailIsAdmin,
        });
      } else if (emailIsAdmin) {
        // Ensure the designated admin account always has admin privileges
        await supabase.from("profiles").update({ is_admin: true }).eq("id", u.id);
      }
      await fetchProfile(u.id);
    },
    [fetchProfile]
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        ensureProfile(s.user).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        ensureProfile(s.user);
      } else {
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, [ensureProfile]);

  const signUp = async (
    email: string,
    password: string,
    fullName: string
  ): Promise<{ needsEmailConfirmation: boolean }> => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (error) throw error;
    return { needsEmailConfirmation: !data.session };
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const signInWithMagicLink = async (email: string, redirectPath?: string) => {
    const base = window.location.origin + import.meta.env.BASE_URL.replace(/\/$/, "");
    const next = redirectPath ? `?next=${encodeURIComponent(redirectPath)}` : "";
    const emailRedirectTo = `${base}/auth/callback${next}`;
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo } });
    if (error) throw error;
  };

  const signInWithGoogle = async (redirectPath?: string) => {
    if (redirectPath) {
      sessionStorage.setItem("pinjam_auth_next", redirectPath);
    }
    const base = window.location.origin + import.meta.env.BASE_URL.replace(/\/$/, "");
    const redirectTo = `${base}/auth/callback`;
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
    if (error) throw error;
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
  };

  const updateProfile = async (updates: Partial<Profile>) => {
    if (!user) throw new Error("Not authenticated");
    const { error } = await supabase
      .from("profiles")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", user.id);
    if (error) throw error;
    setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
  };

  const refreshProfile = async () => {
    if (user) await fetchProfile(user.id);
  };

  const isAdmin =
    (profile?.is_admin ?? false) ||
    (user?.email ?? "").toLowerCase() === ADMIN_EMAIL;

  return (
    <AuthContext.Provider
      value={{ session, user, profile, isAdmin, loading, signUp, signIn, signInWithMagicLink, signInWithGoogle, signOut, updateProfile, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
