---
name: object-storage user-supplied paths
description: Validate client-supplied object-storage paths server-side before persisting/serving them.
---

Any object-storage path that originates from the client (e.g. a chat
attachment, a profile photo) must be validated server-side before it is
stored or later served back to other users.

**Rule:** restrict accepted paths to the normalized `/objects/...` entity
namespace (regex `^/objects/[A-Za-z0-9._\-/]+$`). The upload flow
(`/storage/uploads/request-url` → `normalizeObjectEntityPath`) always
returns `/objects/<id>` paths, so anything else is suspect.

**Why:** without it, a participant can submit an arbitrary path and cause
unintended file exposure to other users in the conversation. Surfaced in
code review of the chat photo/location feature.

**How to apply:** whenever a route accepts an `attachmentPath`/`imagePath`
field from the client, add the regex to the zod schema. Do not trust the
client to only send paths it owns.
