import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db, notificationsTable } from "@workspace/db";
import { getAuthedUser } from "../lib/auth";

const router: IRouter = Router();

type NotificationRow = typeof notificationsTable.$inferSelect;

function serialize(row: NotificationRow) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    listingId: row.listingId ?? null,
    isRead: row.isRead,
    createdAt: row.createdAt.getTime(),
  };
}

// GET /api/notifications — the caller's notifications, newest first
router.get("/notifications", async (req, res): Promise<void> => {
  const user = await getAuthedUser(req.headers.authorization);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const rows = await db
    .select()
    .from(notificationsTable)
    .where(eq(notificationsTable.userId, user.id))
    .orderBy(desc(notificationsTable.createdAt));

  res.json({ notifications: rows.map(serialize) });
});

// POST /api/notifications/:id/read — mark one notification read (owner only)
router.post("/notifications/:id/read", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const user = await getAuthedUser(req.headers.authorization);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  await db
    .update(notificationsTable)
    .set({ isRead: true })
    .where(and(eq(notificationsTable.id, id), eq(notificationsTable.userId, user.id)));

  res.status(204).end();
});

// POST /api/notifications/read-all — mark all the caller's notifications read
router.post("/notifications/read-all", async (req, res): Promise<void> => {
  const user = await getAuthedUser(req.headers.authorization);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  await db
    .update(notificationsTable)
    .set({ isRead: true })
    .where(eq(notificationsTable.userId, user.id));

  res.status(204).end();
});

export default router;
