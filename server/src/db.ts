import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR } from "./config";

fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new Database(path.join(DATA_DIR, "social.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '' CHECK (length(bio) <= 160),
  avatar_url TEXT,
  cover_url TEXT,
  profile_visibility TEXT NOT NULL DEFAULT 'public' CHECK (profile_visibility IN ('public','friends')),
  friends_list_visibility TEXT NOT NULL DEFAULT 'everyone' CHECK (friends_list_visibility IN ('everyone','friends','me')),
  friend_requests_from TEXT NOT NULL DEFAULT 'everyone' CHECK (friend_requests_from IN ('everyone','nobody')),
  default_post_visibility TEXT NOT NULL DEFAULT 'public' CHECK (default_post_visibility IN ('public','friends','me')),
  show_online INTEGER NOT NULL DEFAULT 1,
  notify_likes INTEGER NOT NULL DEFAULT 1,
  notify_comments INTEGER NOT NULL DEFAULT 1,
  notify_requests INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);

CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL DEFAULT '' CHECK (length(content) <= 500),
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','friends','me')),
  created_at TEXT NOT NULL DEFAULT (${NOW}),
  updated_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE INDEX IF NOT EXISTS idx_posts_user ON posts(user_id, id DESC);

CREATE TABLE IF NOT EXISTS post_media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('image','video'))
);
CREATE INDEX IF NOT EXISTS idx_media_post ON post_media(post_id);

CREATE TABLE IF NOT EXISTS likes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (${NOW}),
  PRIMARY KEY (user_id, post_id)
);
CREATE INDEX IF NOT EXISTS idx_likes_post ON likes(post_id);

CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 300),
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id, id);

CREATE TABLE IF NOT EXISTS friend_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined')),
  created_at TEXT NOT NULL DEFAULT (${NOW}),
  UNIQUE (sender_id, receiver_id),
  CHECK (sender_id != receiver_id)
);
CREATE INDEX IF NOT EXISTS idx_requests_receiver ON friend_requests(receiver_id, status);

CREATE TABLE IF NOT EXISTS friendships (
  user_a INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (${NOW}),
  PRIMARY KEY (user_a, user_b),
  CHECK (user_a < user_b)
);
CREATE INDEX IF NOT EXISTS idx_friendships_b ON friendships(user_b);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('like','comment','friend_request','friend_accept')),
  post_id INTEGER REFERENCES posts(id) ON DELETE CASCADE,
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, id DESC);
`);

export type UserRow = {
  id: number;
  email: string;
  username: string;
  password_hash: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  cover_url: string | null;
  profile_visibility: "public" | "friends";
  friends_list_visibility: "everyone" | "friends" | "me";
  friend_requests_from: "everyone" | "nobody";
  default_post_visibility: "public" | "friends" | "me";
  show_online: number;
  notify_likes: number;
  notify_comments: number;
  notify_requests: number;
  created_at: string;
};

export const getUser = (id: number) => db.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
