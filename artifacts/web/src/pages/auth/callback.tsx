import { useEffect } from "react";
import { useLocation } from "wouter";
import { supabase } from "@/lib/supabase";
import { isProfileComplete } from "@/lib/profile";
import type { Profile } from "@/context/AuthContext";

function getRedirectTarget(): string {
  const params = new URLSearchParams(window.location.search);
  const next = params.get("next");
  if (next) return next;
  const stored = sessionStorage.getItem("pinjam_auth_next");
  if (stored) {
    sessionStorage.removeItem("pinjam_auth_next");
    return stored;
  }
  return "/";
}

async function resolveDestination(userId: string, target: string): Promise<string> {
  const { data } = await supabase.from("profiles").select("*").eq("id", userId).single();
  if (!isProfileComplete(data as Profile | null)) {
    return `/auth/complete-profile?next=${encodeURIComponent(target)}`;
  }
  return target;
}

export default function AuthCallbackPage() {
  const [, navigate] = useLocation();

  useEffect(() => {
    const target = getRedirectTarget();

    async function finish() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        navigate(await resolveDestination(session.user.id, target));
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      if (code) {
        const { data, error } = await supabase.auth.exchangeCodeForSession(code);
        if (error || !data.session) { navigate("/auth/login"); return; }
        navigate(await resolveDestination(data.session.user.id, target));
        return;
      }

      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");
      if (accessToken && refreshToken) {
        const { data, error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
        if (error || !data.session) { navigate("/auth/login"); return; }
        navigate(await resolveDestination(data.session.user.id, target));
        return;
      }

      navigate("/auth/login");
    }

    finish();
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto mb-4" />
        <p className="text-sm text-muted-foreground">Signing you in…</p>
      </div>
    </div>
  );
}
