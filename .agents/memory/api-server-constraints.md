---
name: api-server constraints
description: Build/import constraints for artifacts/api-server (esbuild bundle).
---
- The api-server is bundled with esbuild and only resolves @workspace/db and @workspace/api-zod. Importing @workspace/shared fails the build ("Could not resolve").
- **Why:** shared is not a declared/bundled dependency of api-server.
- **How to apply:** Any rental/lifecycle constants (GRACE=3, DUE_SOON=3, LATE_FEE_RATE=0.1) and the ItemStatus union needed server-side are mirrored locally in artifacts/api-server/src/lib/rental.ts. Keep them in lockstep with lib/shared/src/types.ts.
- Restart the "artifacts/api-server: API Server" workflow to apply changes (recurring EADDRINUSE 8080 if not restarted). Web is Vite HMR.
- curl the dev API with the https:// prefix on $REPLIT_DEV_DOMAIN (bare returns 000).
- **Zod create/update schema parity:** when a field is optional+nullable, set it the same way on BOTH CreateListingBody and UpdateListingBody. The web client sends explicit `null` (e.g. `coords?.lat ?? null`), so a create field declared only `.optional()` (not `.nullable()`) silently rejects the whole request. Mirror nullability across create/update.
