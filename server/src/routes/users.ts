import { Router } from "express";
import { requireAuth } from "../auth";
import { db, getUser, type UserRow } from "../db";
import { HttpError, parse } from "../errors";
import { broadcastPresence, isOnline } from "../realtime";
import { canSeeFriendsList, canViewProfile, friendIds, friendState, VISIBLE_POST_SQL } from "../privacy";
import { POST_SELECT, serializePost, serializeSettings, userSummary, type PostRow } from "../serializers";
import { makeUpload, publicUrl, removeUploadedFile, validateMedia } from "../upload";
import { profileSchema, settingsSchema } from "../validation";

const router = Router();
router.use(requireAuth);

const avatarUpload = makeUpload("avatars", 1);
const coverUpload = makeUpload("covers", 1);

const findByUsername = (username: string) => db.prepare("SELECT * FROM users WHERE username = ?").get(username) as UserRow | undefined;

// ----- search and suggestions -----
router.get("/search", (req, res) => {
  const q = String(req.query.q ?? "").trim().slice(0, 40);
  if (!q) return res.json([]);
  const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  const rows = db
    .prepare("SELECT * FROM users WHERE id != ? AND (username LIKE ? ESCAPE '\\' OR display_name LIKE ? ESCAPE '\\') ORDER BY display_name LIMIT 20")
    .all(req.userId!, like, like) as UserRow[];
  res.json(rows.map((u) => ({ ...userSummary(u), ...friendState(req.userId!, u.id), accepts_requests: u.friend_requests_from === "everyone" })));
});

router.get("/suggestions", (req, res) => {
  const me = req.userId!;
  const rows = db
    .prepare(
      `SELECT * FROM users u WHERE u.id != @me AND u.friend_requests_from = 'everyone'
       AND NOT EXISTS (SELECT 1 FROM friendships f WHERE f.user_a = min(@me, u.id) AND f.user_b = max(@me, u.id))
       AND NOT EXISTS (SELECT 1 FROM friend_requests r WHERE r.status = 'pending'
            AND ((r.sender_id = @me AND r.receiver_id = u.id) OR (r.sender_id = u.id AND r.receiver_id = @me)))
       ORDER BY u.id DESC LIMIT 5`
    )
    .all({ me }) as UserRow[];
  res.json(rows.map(userSummary));
});

// ----- my own account (these routes must come before /:username) -----
router.patch("/me", (req, res) => {
  const data = parse(profileSchema, req.body);
  db.prepare("UPDATE users SET display_name = ?, bio = ? WHERE id = ?").run(data.display_name, data.bio, req.userId!);
  const u = getUser(req.userId!)!;
  res.json({ ...userSummary(u), bio: u.bio });
});

for (const [name, column, upload, dir] of [
  ["avatar", "avatar_url", avatarUpload, "avatars"],
  ["cover", "cover_url", coverUpload, "covers"],
] as const) {
  router.post(`/me/${name}`, upload.single("file"), (req, res) => {
    if (!req.file) throw new HttpError(400, "Choose an image first.");
    validateMedia([req.file], "images");
    const old = (getUser(req.userId!) as unknown as Record<string, string | null>)[column];
    const url = publicUrl(req.file, dir);
    db.prepare(`UPDATE users SET ${column} = ? WHERE id = ?`).run(url, req.userId!);
    removeUploadedFile(old);
    res.json({ url });
  });
}

router.get("/me/settings", (req, res) => res.json(serializeSettings(getUser(req.userId!)!)));

router.patch("/me/settings", (req, res) => {
  const data = parse(settingsSchema, req.body);
  const entries = Object.entries(data).filter(([, v]) => v !== undefined);
  if (entries.length > 0) {
    // Column names come from the zod schema keys above, never from user input
    const sets = entries.map(([k]) => `${k} = @${k}`).join(", ");
    const values = Object.fromEntries(entries.map(([k, v]) => [k, typeof v === "boolean" ? Number(v) : v]));
    db.prepare(`UPDATE users SET ${sets} WHERE id = @id`).run({ ...values, id: req.userId! });
  }
  if ("show_online" in data) broadcastPresence(req.userId!);
  res.json(serializeSettings(getUser(req.userId!)!));
});

// ----- other people's profiles -----
router.get("/:username", (req, res) => {
  const me = req.userId!;
  const target = findByUsername(String(req.params.username));
  if (!target) throw new HttpError(404, "User not found.");

  const { state, requestId } = friendState(me, target.id);
  const base = {
    ...userSummary(target),
    friend_state: state,
    request_id: requestId,
    accepts_requests: target.friend_requests_from === "everyone",
  };

  if (!canViewProfile(me, target, state)) {
    // Private profile: only name and avatar are shown
    return res.json({ ...base, restricted: true, bio: "", cover_url: null, created_at: null, post_count: null, friend_count: null, friends_visible: false });
  }

  const postCount = (
    db.prepare(`SELECT COUNT(*) AS n FROM posts p JOIN users u ON u.id = p.user_id WHERE p.user_id = @uid AND ${VISIBLE_POST_SQL}`).get({ uid: target.id, me }) as { n: number }
  ).n;
  const friendsVisible = canSeeFriendsList(me, target, state);
  res.json({
    ...base,
    restricted: false,
    bio: target.bio,
    cover_url: target.cover_url,
    created_at: target.created_at,
    post_count: postCount,
    friend_count: friendsVisible ? friendIds(target.id).length : null,
    friends_visible: friendsVisible,
  });
});

router.get("/:username/posts", (req, res) => {
  const me = req.userId!;
  const target = findByUsername(String(req.params.username));
  if (!target) throw new HttpError(404, "User not found.");
  const before = req.query.before ? Number(req.query.before) : null;
  const limit = 10;
  const rows = db
    .prepare(`${POST_SELECT} WHERE p.user_id = @uid AND ${VISIBLE_POST_SQL} AND (@before IS NULL OR p.id < @before) ORDER BY p.id DESC LIMIT @limit`)
    .all({ uid: target.id, me, before, limit: limit + 1 }) as PostRow[];
  res.json({ posts: rows.slice(0, limit).map((r) => serializePost(r, me)), hasMore: rows.length > limit });
});

router.get("/:username/friends", (req, res) => {
  const me = req.userId!;
  const target = findByUsername(String(req.params.username));
  if (!target) throw new HttpError(404, "User not found.");
  const { state } = friendState(me, target.id);
  if (!canSeeFriendsList(me, target, state)) throw new HttpError(403, "This friends list is private.");
  const friends = friendIds(target.id).map((id) => getUser(id)!);
  res.json(friends.map((f) => ({ ...userSummary(f), online: isOnline(f.id) && (me === target.id || state === "friends" || me === f.id) })));
});

export default router;
