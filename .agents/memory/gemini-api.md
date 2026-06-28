---
name: Gemini API integration
description: Non-obvious facts about calling the Gemini REST API from the api-server (key format, auth transport, models).
---

# Gemini API (generativelanguage.googleapis.com) integration

Used by `artifacts/api-server/src/routes/ai.ts` (POST `/api/ai/suggest-listing`) — multimodal image→listing suggestions.

## Key format: `AQ.` prefix is VALID
- Google AI Studio now issues "auth keys" prefixed `AQ.` (~53 chars) instead of the old `AIzaSy...` (~39 chars) "standard keys". Standard keys are being deprecated through 2026.
- **Do NOT validate key shape** (no `startsWith("AIza")` checks). Treat the key as an opaque string — the provider can rebrand the format anytime.

## Misleading errors
- A valid `AQ.` key can still return `400 API_KEY_INVALID` — that error is about the auth transport, not a bad key. Don't assume the user pasted the wrong key; check transport + model first.
- A model with no free-tier quota returns `429 RESOURCE_EXHAUSTED` with `limit: 0`. Treat 429 as "try a different model", not a hard failure.

## How to call it (what works)
- Pass the key via the `x-goog-api-key` request header (NOT `?key=` query param, NOT `Authorization: Bearer`).
- Free-tier models that work: `gemini-2.5-flash-lite` (primary) + `gemini-2.5-flash` (fallback). The `gemini-2.0-*` family had `limit: 0` (no free quota) for this project.
- **Why:** quota and model availability are per-project and shift over time; don't hardcode trust in a single model — fall back on 404/429. Probe candidates with `curl` + `$GEMINI_API_KEY` (available in api-server env) without exposing the value.
