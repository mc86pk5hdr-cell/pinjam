---
name: OAuth + Vite HMR runtime-error overlay overflow
description: Why "Maximum call stack size exceeded" overlay appears during Google OAuth sign-up in dev, and the fix
---

# Spurious "Maximum call stack size exceeded" overlay during OAuth sign-up

Symptom: signing in/up with Google in the dev preview pops a `[plugin:runtime-error-plugin]`
overlay reading "Maximum call stack size exceeded." The logged `[RUNTIME_ERROR]` stack is
entirely Vite HMR `ws` Receiver + `@replit/vite-plugin-runtime-error-modal` frames — **zero
application frames**.

Mechanism: OAuth does a full-page redirect to the provider and back, which tears down and
reconnects Vite's HMR WebSocket. The plugin injects a browser client that hooks
`window.onerror`/`unhandledrejection` → `sendError()` → `hot.send()`. While the socket is
mid-reconnect `hot.send` throws, which re-triggers the global error handler → recurses in the
browser. The huge stack string is shipped to the dev server, whose regex `rewriteStacktrace`
then overflows too — producing a log full of Vite/Node frames.

**Why it matters:** This is a **dev-tooling artifact only**. Production builds contain no
`@vite/client`, no HMR socket, and no runtime-error-modal plugin, so the published OAuth flow
is unaffected. Do NOT chase it as an app-logic recursion — the app auth flow (AuthContext,
auth/callback, complete-profile) is sound.

**How to apply / fix:** The plugin routes its overlay through Vite's standard `{type:"error"}`
message, so `server.hmr.overlay = false` in the app's `vite.config.ts` suppresses the overlay.
That is the fix applied for `artifacts/web`. If overlay noise persists, the heavier option is
removing `runtimeErrorOverlay()` from the dev plugins array.
