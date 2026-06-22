---
name: Supabase OAuth redirect + multi-artifact deployment 404 picker
description: Why Google sign-in lands on the deployment root 404 artifact picker, and the dashboard fix
---

# Google sign-in lands on root 404 "artifact picker" instead of the web app

Symptom: after "Continue with Google", the user lands on the Replit deployment
root which shows a "404 — Not Found / This deployment has the following artifacts:
/mobile/ /web/" picker, instead of the web app.

Cause: this is a **multi-artifact deployment** — the web app is served under base
path `/web/` (artifact.toml `previewPath = "/web/"`, `BASE_PATH=/web/`), mobile
under `/mobile/`. The root path `/` is served by no artifact, so Replit shows the
picker. The app code correctly requests `redirectTo = <origin>/web/auth/callback`,
but Supabase only honors a `redirectTo` that matches its **Redirect URLs**
allowlist; otherwise it falls back to the dashboard **Site URL**. If Site URL is
the bare deployment root, OAuth returns to `/` → the 404 picker.

**Why it matters:** This is NOT an app bug and NOT fixable in code — it's Supabase
dashboard config (Authentication → URL Configuration). We only hold the anon key,
not a management token, so the user must set it.

**How to apply / fix:** In Supabase → Authentication → URL Configuration:
- Site URL = `<deployment-origin>/web/` (must include the `/web/` artifact base).
- Redirect URLs: add `<deployment-origin>/web/**` and `<dev-origin>/web/**`.
Any new artifact base path or new deployment domain needs its own `/<base>/**`
entry here too.
