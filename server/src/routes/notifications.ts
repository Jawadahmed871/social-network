import { Router } from "express";
import { requireAuth } from "../auth";
import { db } from "../db";
import { HttpError } from "../errors";
import { unreadCount } from "../notifications";
import { NOTIFICATION_SELECT, serializeNotification, type NotificationRow } from "../serializers";

const router = Router();
router.use(requireAuth);

router.get("/", (req, res) => {
  const rows = db.prepare(`${NOTIFICATION_SELECT} WHERE n.user_id = ? ORDER BY n.id DESC LIMIT 50`).all(req.userId!) as NotificationRow[];
  res.json({ notifications: rows.map(serializeNotification), unread: unreadCount(req.userId!) });
});

router.post("/read-all", (req, res) => {
  db.prepare("UPDATE notifications SET read = 1 WHERE user_id = ?").run(req.userId!);
  res.json({ unread: 0 });
});

router.post("/:id/read", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new HttpError(404, "Notification not found.");
  db.prepare("UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?").run(id, req.userId!);
  res.json({ unread: unreadCount(req.userId!) });
});

export default router;
