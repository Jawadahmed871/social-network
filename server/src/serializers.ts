import { db, type UserRow } from "./db";

export type Visibility = "public" | "friends" | "me";

export type PostRow = {
  id: number;
  user_id: number;
  content: string;
  visibility: Visibility;
  created_at: string;
  updated_at: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
};

export const POST_SELECT = `SELECT p.id, p.user_id, p.content, p.visibility, p.created_at, p.updated_at,
  u.username, u.display_name, u.avatar_url FROM posts p JOIN users u ON u.id = p.user_id`;

export const COMMENT_SELECT = `SELECT c.id, c.post_id, c.user_id, c.content, c.created_at,
  u.username, u.display_name, u.avatar_url FROM comments c JOIN users u ON u.id = c.user_id`;

export const NOTIFICATION_SELECT = `SELECT n.id, n.type, n.post_id, n.read, n.created_at,
  u.id AS user_id, u.username, u.display_name, u.avatar_url FROM notifications n JOIN users u ON u.id = n.actor_id`;

type SummarySource = { id?: number; user_id?: number; username: string; display_name: string; avatar_url: string | null };

export const userSummary = (u: SummarySource & { id: number }) => ({
  id: u.id,
  username: u.username,
  display_name: u.display_name,
  avatar_url: u.avatar_url,
});

const summaryFromJoined = (row: SummarySource & { user_id: number }) => ({
  id: row.user_id,
  username: row.username,
  display_name: row.display_name,
  avatar_url: row.avatar_url,
});

const mediaStmt = db.prepare("SELECT id, url, type FROM post_media WHERE post_id = ? ORDER BY id");
const likeCountStmt = db.prepare("SELECT COUNT(*) AS n FROM likes WHERE post_id = ?");
const commentCountStmt = db.prepare("SELECT COUNT(*) AS n FROM comments WHERE post_id = ?");
const likedStmt = db.prepare("SELECT 1 FROM likes WHERE post_id = ? AND user_id = ?");

export const likeCount = (postId: number) => (likeCountStmt.get(postId) as { n: number }).n;
export const commentCount = (postId: number) => (commentCountStmt.get(postId) as { n: number }).n;

export function serializePost(row: PostRow, viewerId: number) {
  return {
    id: row.id,
    user: summaryFromJoined(row),
    content: row.content,
    visibility: row.visibility,
    created_at: row.created_at,
    updated_at: row.updated_at,
    media: mediaStmt.all(row.id),
    like_count: likeCount(row.id),
    comment_count: commentCount(row.id),
    liked: !!likedStmt.get(row.id, viewerId),
  };
}

export type CommentRow = {
  id: number;
  post_id: number;
  user_id: number;
  content: string;
  created_at: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
};

export const serializeComment = (row: CommentRow) => ({
  id: row.id,
  post_id: row.post_id,
  user: summaryFromJoined(row),
  content: row.content,
  created_at: row.created_at,
});

export type NotificationRow = {
  id: number;
  type: "like" | "comment" | "friend_request" | "friend_accept";
  post_id: number | null;
  read: number;
  created_at: string;
  user_id: number;
  username: string;
  display_name: string;
  avatar_url: string | null;
};

export const serializeNotification = (row: NotificationRow) => ({
  id: row.id,
  type: row.type,
  post_id: row.post_id,
  read: !!row.read,
  created_at: row.created_at,
  actor: summaryFromJoined(row),
});

export const serializeSettings = (u: UserRow) => ({
  profile_visibility: u.profile_visibility,
  friends_list_visibility: u.friends_list_visibility,
  friend_requests_from: u.friend_requests_from,
  default_post_visibility: u.default_post_visibility,
  show_online: !!u.show_online,
  notify_likes: !!u.notify_likes,
  notify_comments: !!u.notify_comments,
  notify_requests: !!u.notify_requests,
});

/** The logged-in user's own data (the only place the email is ever returned). */
export const serializeMe = (u: UserRow) => ({
  ...userSummary(u),
  email: u.email,
  bio: u.bio,
  cover_url: u.cover_url,
  created_at: u.created_at,
  settings: serializeSettings(u),
});
