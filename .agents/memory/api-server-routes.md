---
name: API server route conventions
description: How routes are mounted in artifacts/api-server and the body-size limit for image payloads.
---

# api-server route conventions

- `app.ts` mounts the aggregate router at `app.use("/api", router)`. Each sub-router in `src/routes/*` therefore defines paths WITHOUT the `/api` prefix (e.g. `/notifications`, `/storage/...`, `/ai/suggest-listing`).
- **Pitfall:** writing `router.post("/api/ai/...")` inside a sub-router produces the real path `/api/api/ai/...` → 404. The frontend `apiUrl()` helper prepends `/api`, so the client calls `/api/ai/...` and gets 404.

## Body size
- `express.json()` / `express.urlencoded()` are configured with `limit: "15mb"` because some endpoints (AI image suggestions) receive base64-encoded images. The default 100KB limit silently 413s, and the client `res.json()` then throws a generic "could not connect" error.
