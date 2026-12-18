import { Router } from "express";
import { requireAuth } from "../auth";
import { db, getUser } from "../db";
import { HttpError, parse } from "../errors";
import { notify, removeNotification } from "../notifications";
import { areFriends, friendIds } from "../privacy";
import { broadcastPresence, emitToUsers, isOnline } from "../realtime";
import { userSummary } from "../serializers";
import { friendRequestSchema } from "../validation";

const router = Router();
router.use(requireAuth);

type RequestRow = { id: number; sender_id: number; receiver_id: number; status: string; created_at: string };
const getRequest = (id: number) => db.prepare("SELECT * FROM friend_requests WHERE id = ?").get(id) as RequestRow | undefined;
const numericId = (value: string) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, "Not found.");
  return id;
};
const tellBoth = (a: number, b: number) => emitToUsers([a, b], "friend:update", { users: [a, b] });

// ----- lists -----
router.get("/", (req, res) => {
  const friends = friendIds(req.userId!).map((id) => getUser(id)!);
  res.json(friends.map((f) => ({ ...userSummary(f), online: isOnline(f.id) })));
});

router.get("/requests", (req, res) => {
  const me = req.userId!;
  const select = (join: "sender_id" | "receiver_id", where: "receiver_id" | "sender_id") =>
    (
      db
        .prepare(`SELECT r.id, r.created_at, u.id AS uid FROM friend_requests r JOIN users u ON u.id = r.${join} WHERE r.${where} = ? AND r.status = 'pending' ORDER BY r.id DESC`)
        .all(me) as { id: number; created_at: string; uid: number }[]
    ).map((r) => ({ id: r.id, created_at: r.created_at, user: userSummary(getUser(r.uid)!) }));
  res.json({ received: select("sender_id", "receiver_id"), sent: select("receiver_id", "sender_id") });
});

// ----- send / cancel / accept / decline -----
router.post("/requests", (req, res) => {
  const me = req.userId!;
  const { userId } = parse(friendRequestSchema, req.body);
  if (userId === me) throw new HttpError(400, "You cannot add yourself.");
  const target = getUser(userId);
  if (!target) throw new HttpError(404, "User not found.");
  if (target.friend_requests_from === "nobody") throw new HttpError(403, "This person is not accepting friend requests.");
  if (areFriends(me, userId)) throw new HttpError(409, "You are already friends.");

  const incoming = db.prepare("SELECT 1 FROM friend_requests WHERE sender_id = ? AND receiver_id = ? AND status = 'pending'").get(userId, me);
  if (incoming) throw new HttpError(409, "This person already sent you a request. Accept it instead.");

  const existing = db.prepare("SELECT * FROM friend_requests WHERE sender_id = ? AND receiver_id = ?").get(me, userId) as RequestRow | undefined;
  let requestId: number;
  if (existing?.status === "pending") throw new HttpError(409, "Request already sent.");
  if (existing) {
    db.prepare("UPDATE friend_requests SET status = 'pending', created_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?").run(existing.id);
    requestId = existing.id;
  } else {
    requestId = Number(db.prepare("INSERT INTO friend_requests (sender_id, receiver_id) VALUES (?, ?)").run(me, userId).lastInsertRowid);
  }
  notify(userId, me, "friend_request");
  tellBoth(me, userId);
  res.status(201).json({ id: requestId });
});

router.delete("/requests/:id", (req, res) => {
  const me = req.userId!;
  const request = getRequest(numericId(req.params.id));
  if (!request || request.sender_id !== me || request.status !== "pending") throw new HttpError(404, "Request not found.");
  db.prepare("DELETE FROM friend_requests WHERE id = ?").run(request.id);
  removeNotification(request.receiver_id, me, "friend_request");
  tellBoth(me, request.receiver_id);
  res.status(204).end();
});

router.post("/requests/:id/accept", (req, res) => {
  const me = req.userId!;
  const request = getRequest(numericId(req.params.id));
  if (!request || request.receiver_id !== me || request.status !== "pending") throw new HttpError(404, "Request not found.");
  db.transaction(() => {
    db.prepare("UPDATE friend_requests SET status = 'accepted' WHERE id = ?").run(request.id);
    db.prepare("INSERT OR IGNORE INTO friendships (user_a, user_b) VALUES (?, ?)").run(Math.min(me, request.sender_id), Math.max(me, request.sender_id));
  })();
  notify(request.sender_id, me, "friend_accept");
  tellBoth(me, request.sender_id);
  broadcastPresence(me);
  broadcastPresence(request.sender_id);
  res.json({ ok: true });
});

router.post("/requests/:id/decline", (req, res) => {
  const me = req.userId!;
  const request = getRequest(numericId(req.params.id));
  if (!request || request.receiver_id !== me || request.status !== "pending") throw new HttpError(404, "Request not found.");
  db.prepare("UPDATE friend_requests SET status = 'declined' WHERE id = ?").run(request.id);
  tellBoth(me, request.sender_id);
  res.json({ ok: true });
});

// ----- unfriend -----
router.delete("/:userId", (req, res) => {
  const me = req.userId!;
  const other = numericId(req.params.userId);
  const info = db.prepare("DELETE FROM friendships WHERE user_a = ? AND user_b = ?").run(Math.min(me, other), Math.max(me, other));
  if (info.changes === 0) throw new HttpError(404, "You are not friends.");
  db.prepare("DELETE FROM friend_requests WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)").run(me, other, other, me);
  tellBoth(me, other);
  res.status(204).end();
});

export default router;
