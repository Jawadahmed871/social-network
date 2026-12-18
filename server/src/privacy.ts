import { db, type UserRow } from "./db";
import { POST_SELECT, type PostRow } from "./serializers";

export type FriendState = "none" | "friends" | "sent" | "received" | "self";

const friendStmt = db.prepare("SELECT 1 FROM friendships WHERE user_a = ? AND user_b = ?");

export const areFriends = (a: number, b: number) => a !== b && !!friendStmt.get(Math.min(a, b), Math.max(a, b));

export const friendIds = (id: number): number[] =>
  (
    db
      .prepare("SELECT CASE WHEN user_a = @id THEN user_b ELSE user_a END AS fid FROM friendships WHERE user_a = @id OR user_b = @id")
      .all({ id }) as { fid: number }[]
  ).map((r) => r.fid);

/**
 * SQL condition for the posts that the viewer (@me) is allowed to see.
 * Needs the aliases p (posts) and u (the author's row in users).
 * This is the server-side privacy rule: it is used for every query that returns posts.
 */
export const VISIBLE_POST_SQL = `(
  p.user_id = @me
  OR (p.visibility = 'public' AND (u.profile_visibility = 'public' OR EXISTS (
        SELECT 1 FROM friendships f WHERE f.user_a = min(@me, p.user_id) AND f.user_b = max(@me, p.user_id))))
  OR (p.visibility = 'friends' AND EXISTS (
        SELECT 1 FROM friendships f WHERE f.user_a = min(@me, p.user_id) AND f.user_b = max(@me, p.user_id)))
)`;

/** Returns the post only if the viewer is allowed to see it. */
export function findVisiblePost(viewerId: number, postId: number): PostRow | undefined {
  return db.prepare(`${POST_SELECT} WHERE p.id = @id AND ${VISIBLE_POST_SQL}`).get({ id: postId, me: viewerId }) as PostRow | undefined;
}

export function friendState(viewerId: number, targetId: number): { state: FriendState; requestId: number | null } {
  if (viewerId === targetId) return { state: "self", requestId: null };
  if (areFriends(viewerId, targetId)) return { state: "friends", requestId: null };
  const req = db
    .prepare(
      `SELECT id, sender_id FROM friend_requests WHERE status = 'pending'
       AND ((sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?))`
    )
    .get(viewerId, targetId, targetId, viewerId) as { id: number; sender_id: number } | undefined;
  if (!req) return { state: "none", requestId: null };
  return { state: req.sender_id === viewerId ? "sent" : "received", requestId: req.id };
}

export const canViewProfile = (viewerId: number, target: UserRow, state: FriendState) =>
  viewerId === target.id || target.profile_visibility === "public" || state === "friends";

export function canSeeFriendsList(viewerId: number, target: UserRow, state: FriendState) {
  if (!canViewProfile(viewerId, target, state)) return false;
  if (viewerId === target.id) return true;
  if (target.friends_list_visibility === "me") return false;
  if (target.friends_list_visibility === "friends") return state === "friends";
  return true;
}

/** Who should receive live updates about a post. */
export function postAudience(post: { user_id: number; visibility: string }): { all: boolean; userIds: number[] } {
  if (post.visibility === "me") return { all: false, userIds: [post.user_id] };
  const author = db.prepare("SELECT profile_visibility FROM users WHERE id = ?").get(post.user_id) as { profile_visibility: string } | undefined;
  if (post.visibility === "public" && author?.profile_visibility === "public") return { all: true, userIds: [post.user_id] };
  return { all: false, userIds: [post.user_id, ...friendIds(post.user_id)] };
}
