import { useEffect } from "react";
import { useLocation } from "wouter";
import { supabase } from "@/lib/supabase";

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

export default function AuthCallbackPage() {
  const [, navigate] = useLocation();

  useEffect(() => {
    const target = getRedirectTarget();

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        navigate(target);
      } else {
        supabase.auth
          .exchangeCodeForSession(window.location.href)
          .then(() => navigate(target))
          .catch(() => navigate("/auth/login"));
      }
    });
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
