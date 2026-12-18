import { db } from "./db";
import { emitToUsers } from "./realtime";
import { NOTIFICATION_SELECT, serializeNotification, type NotificationRow } from "./serializers";

type NotificationType = "like" | "comment" | "friend_request" | "friend_accept";

const preference: Record<NotificationType, string> = {
  like: "notify_likes",
  comment: "notify_comments",
  friend_request: "notify_requests",
  friend_accept: "notify_requests",
};

export const unreadCount = (userId: number) =>
  (db.prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read = 0").get(userId) as { n: number }).n;

/** Creates a notification (never for your own actions) and pushes it live. */
export function notify(userId: number, actorId: number, type: NotificationType, postId: number | null = null) {
  if (userId === actorId) return;
  const prefs = db.prepare(`SELECT ${preference[type]} AS enabled FROM users WHERE id = ?`).get(userId) as { enabled: number } | undefined;
  if (!prefs?.enabled) return;

  if (type === "like") {
    const exists = db.prepare("SELECT 1 FROM notifications WHERE user_id = ? AND actor_id = ? AND type = 'like' AND post_id = ?").get(userId, actorId, postId);
    if (exists) return;
  }

  const info = db.prepare("INSERT INTO notifications (user_id, actor_id, type, post_id) VALUES (?, ?, ?, ?)").run(userId, actorId, type, postId);
  const row = db.prepare(`${NOTIFICATION_SELECT} WHERE n.id = ?`).get(info.lastInsertRowid) as NotificationRow;
  emitToUsers([userId], "notification:new", { notification: serializeNotification(row), unread: unreadCount(userId) });
}

/** Removes a notification (for example after an un-like) and tells the user's screens to refresh. */
export function removeNotification(userId: number, actorId: number, type: NotificationType, postId: number | null = null) {
  db.prepare("DELETE FROM notifications WHERE user_id = ? AND actor_id = ? AND type = ? AND (post_id IS ? OR post_id = ?)").run(userId, actorId, type, postId, postId);
  emitToUsers([userId], "notification:sync", { unread: unreadCount(userId) });
}
