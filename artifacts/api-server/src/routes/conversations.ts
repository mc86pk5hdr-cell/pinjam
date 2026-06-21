import { Router, type IRouter } from "express";
import { and, count, desc, eq, gt, inArray, ne } from "drizzle-orm";
import {
  db,
  conversationsTable,
  conversationParticipantsTable,
  messagesTable,
} from "@workspace/db";
import { z } from "zod";

const router: IRouter = Router();

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

function sanitize(str: string): string {
  return str.replace(/[<>]/g, "").trim().slice(0, 2000);
}

// ─── Helper: build a full conversation payload ────────────────────────────────

async function buildConversationPayload(convId: string, forUserId: string) {
  const [conv] = await db
    .select()
    .from(conversationsTable)
    .where(eq(conversationsTable.id, convId))
    .limit(1);
  if (!conv) return null;

  const participants = await db
    .select()
    .from(conversationParticipantsTable)
    .where(eq(conversationParticipantsTable.conversationId, convId));

  const [lastMsg] = await db
    .select()
    .from(messagesTable)
    .where(
      and(
        eq(messagesTable.conversationId, convId),
        eq(messagesTable.isDeleted, false)
      )
    )
    .orderBy(desc(messagesTable.createdAt))
    .limit(1);

  const me = participants.find((p) => p.userId === forUserId);
  let unreadCount = 0;
  if (me) {
    const where = me.lastReadAt
      ? and(
          eq(messagesTable.conversationId, convId),
          eq(messagesTable.isDeleted, false),
          ne(messagesTable.senderId, forUserId),
          gt(messagesTable.createdAt, me.lastReadAt)
        )
      : and(
          eq(messagesTable.conversationId, convId),
          eq(messagesTable.isDeleted, false),
          ne(messagesTable.senderId, forUserId)
        );
    const [{ value }] = await db
      .select({ value: count() })
      .from(messagesTable)
      .where(where);
    unreadCount = Number(value ?? 0);
  }

  return { ...conv, participants, lastMessage: lastMsg ?? null, unreadCount };
}

// ─── POST /api/conversations ──────────────────────────────────────────────────
// Find or create a 1-to-1 conversation (optionally scoped to a listing)

const CreateConversationBody = z.object({
  initiatorId: z.string().min(1),
  initiatorName: z.string().min(1),
  recipientId: z.string().min(1),
  recipientName: z.string().min(1),
  relatedListingId: z.string().optional(),
  relatedListingTitle: z.string().optional(),
  relatedBookingId: z.string().optional(),
});

router.post("/conversations", async (req, res): Promise<void> => {
  const parsed = CreateConversationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const {
    initiatorId,
    initiatorName,
    recipientId,
    recipientName,
    relatedListingId,
    relatedListingTitle,
    relatedBookingId,
  } = parsed.data;

  // Find all conversations where initiator participates
  const initiatorRows = await db
    .select({ conversationId: conversationParticipantsTable.conversationId })
    .from(conversationParticipantsTable)
    .where(eq(conversationParticipantsTable.userId, initiatorId));

  const initiatorConvIds = initiatorRows.map((r) => r.conversationId);

  if (initiatorConvIds.length > 0) {
    // Find those where recipient also participates
    const sharedRows = await db
      .select({ conversationId: conversationParticipantsTable.conversationId })
      .from(conversationParticipantsTable)
      .where(
        and(
          inArray(
            conversationParticipantsTable.conversationId,
            initiatorConvIds
          ),
          eq(conversationParticipantsTable.userId, recipientId)
        )
      );

    if (sharedRows.length > 0) {
      const sharedIds = sharedRows.map((r) => r.conversationId);

      // If scoped to a listing, find the matching one
      if (relatedListingId) {
        const [existing] = await db
          .select()
          .from(conversationsTable)
          .where(
            and(
              inArray(conversationsTable.id, sharedIds),
              eq(conversationsTable.relatedListingId, relatedListingId)
            )
          )
          .limit(1);

        if (existing) {
          const payload = await buildConversationPayload(existing.id, initiatorId);
          res.json(payload);
          return;
        }
      } else {
        // Return the most recent shared conversation
        const [existing] = await db
          .select()
          .from(conversationsTable)
          .where(inArray(conversationsTable.id, sharedIds))
          .orderBy(desc(conversationsTable.updatedAt))
          .limit(1);

        if (existing) {
          const payload = await buildConversationPayload(existing.id, initiatorId);
          res.json(payload);
          return;
        }
      }
    }
  }

  // Create a new conversation
  const convId = generateId();
  await db.insert(conversationsTable).values({
    id: convId,
    relatedListingId: relatedListingId ?? null,
    relatedListingTitle: relatedListingTitle ?? null,
    relatedBookingId: relatedBookingId ?? null,
  });

  await db.insert(conversationParticipantsTable).values([
    {
      id: generateId(),
      conversationId: convId,
      userId: initiatorId,
      userName: initiatorName,
    },
    {
      id: generateId(),
      conversationId: convId,
      userId: recipientId,
      userName: recipientName,
    },
  ]);

  const payload = await buildConversationPayload(convId, initiatorId);
  res.status(201).json(payload);
});

// ─── GET /api/conversations?userId= ──────────────────────────────────────────
// List all conversations for a user, sorted newest-first

router.get("/conversations", async (req, res): Promise<void> => {
  const userId = typeof req.query.userId === "string" ? req.query.userId : null;
  if (!userId) {
    res.status(400).json({ error: "userId query param required" });
    return;
  }

  const participantRows = await db
    .select({ conversationId: conversationParticipantsTable.conversationId })
    .from(conversationParticipantsTable)
    .where(eq(conversationParticipantsTable.userId, userId));

  if (participantRows.length === 0) {
    res.json([]);
    return;
  }

  const convIds = participantRows.map((r) => r.conversationId);
  const payloads = await Promise.all(
    convIds.map((id) => buildConversationPayload(id, userId))
  );

  const result = payloads
    .filter(Boolean)
    .sort((a, b) => {
      const aTime =
        a!.lastMessage?.createdAt?.getTime() ?? a!.updatedAt.getTime();
      const bTime =
        b!.lastMessage?.createdAt?.getTime() ?? b!.updatedAt.getTime();
      return bTime - aTime;
    });

  res.json(result);
});

// ─── GET /api/conversations/:id/messages ─────────────────────────────────────
// Paginated messages — newest first, use ?before=<ISO> to load older pages

router.get("/conversations/:id/messages", async (req, res): Promise<void> => {
  const convId = req.params.id;
  const limit = Math.min(Number(req.query.limit ?? 50), 100);
  const before = typeof req.query.before === "string" ? req.query.before : null;

  const conditions = [
    eq(messagesTable.conversationId, convId),
    eq(messagesTable.isDeleted, false),
  ];
  if (before) {
    conditions.push(
      // @ts-ignore – gt on timestamp works at runtime
      ne(messagesTable.createdAt, new Date(0)) // placeholder to satisfy TS
    );
  }

  // Fetch all non-deleted messages for this conversation (oldest first)
  let query = db
    .select()
    .from(messagesTable)
    .where(
      and(
        eq(messagesTable.conversationId, convId),
        eq(messagesTable.isDeleted, false)
      )
    )
    .orderBy(messagesTable.createdAt)
    .$dynamic();

  const rows = await query;

  // Apply before-cursor client-side (simpler than building dynamic where)
  let filtered = rows;
  if (before) {
    const beforeDate = new Date(before).getTime();
    filtered = rows.filter((m) => m.createdAt.getTime() < beforeDate);
  }

  // Return the last `limit` rows (most recent within the page)
  const page = filtered.slice(-limit);
  res.json(page);
});

// ─── POST /api/conversations/:id/messages ─────────────────────────────────────
// Send a new message

const SendMessageBody = z
  .object({
    senderId: z.string().min(1),
    senderName: z.string().min(1),
    text: z.string().max(2000).optional(),
    // Object-storage path produced by the upload flow; must be an /objects/ entity.
    attachmentPath: z
      .string()
      .max(500)
      .regex(/^\/objects\/[A-Za-z0-9._\-/]+$/, "Invalid attachment path")
      .optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    locationLabel: z.string().max(200).optional(),
  })
  // Coordinates must be supplied together, never half a location.
  .refine((d) => (d.latitude == null) === (d.longitude == null), {
    message: "Both latitude and longitude are required to share a location",
  })
  // A message must carry text, an attachment, or a location.
  .refine(
    (d) =>
      (d.text != null && d.text.trim().length > 0) ||
      (d.attachmentPath != null && d.attachmentPath.length > 0) ||
      (d.latitude != null && d.longitude != null),
    { message: "Message must contain text, an attachment, or a location" }
  );

router.post("/conversations/:id/messages", async (req, res): Promise<void> => {
  const convId = req.params.id;

  // Verify conversation exists
  const [conv] = await db
    .select({ id: conversationsTable.id })
    .from(conversationsTable)
    .where(eq(conversationsTable.id, convId))
    .limit(1);

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const parsed = SendMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { senderId, senderName, text, attachmentPath, latitude, longitude, locationLabel } =
    parsed.data;

  // Verify sender is a participant
  const [participant] = await db
    .select({ id: conversationParticipantsTable.id })
    .from(conversationParticipantsTable)
    .where(
      and(
        eq(conversationParticipantsTable.conversationId, convId),
        eq(conversationParticipantsTable.userId, senderId)
      )
    )
    .limit(1);

  if (!participant) {
    res.status(403).json({ error: "Not a participant in this conversation" });
    return;
  }

  const msgId = generateId();
  await db.insert(messagesTable).values({
    id: msgId,
    conversationId: convId,
    senderId,
    senderName,
    text: text ? sanitize(text) : "",
    attachmentPath: attachmentPath ?? null,
    latitude: latitude != null ? latitude.toString() : null,
    longitude: longitude != null ? longitude.toString() : null,
    locationLabel: locationLabel ? sanitize(locationLabel) : null,
  });

  // Touch conversation updatedAt
  await db
    .update(conversationsTable)
    .set({ updatedAt: new Date() })
    .where(eq(conversationsTable.id, convId));

  const [msg] = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.id, msgId))
    .limit(1);

  res.status(201).json(msg);
});

// ─── POST /api/conversations/:id/read ────────────────────────────────────────
// Mark all messages as read for a user

router.post("/conversations/:id/read", async (req, res): Promise<void> => {
  const convId = req.params.id;
  const { userId } = z.object({ userId: z.string().min(1) }).parse(req.body);

  await db
    .update(conversationParticipantsTable)
    .set({ lastReadAt: new Date() })
    .where(
      and(
        eq(conversationParticipantsTable.conversationId, convId),
        eq(conversationParticipantsTable.userId, userId)
      )
    );

  res.json({ ok: true });
});

export default router;
