import { Router } from "express";
import { requireAuth } from "../auth";
import { db, getUser } from "../db";
import { HttpError, parse } from "../errors";
import { notify, removeNotification } from "../notifications";
import { findVisiblePost, postAudience, VISIBLE_POST_SQL } from "../privacy";
import { emitToAudience } from "../realtime";
import { COMMENT_SELECT, commentCount, likeCount, POST_SELECT, serializeComment, serializePost, type CommentRow, type PostRow } from "../serializers";
import { makeUpload, publicUrl, removeUploadedFile, validateMedia } from "../upload";
import { commentSchema, postSchema, postUpdateSchema } from "../validation";

export const postsRouter = Router();
export const commentsRouter = Router();
postsRouter.use(requireAuth);
commentsRouter.use(requireAuth);

const postUpload = makeUpload("posts", 4);

const getPostRow = (id: number) => db.prepare(`${POST_SELECT} WHERE p.id = ?`).get(id) as PostRow | undefined;
const idParam = (value: string) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, "Post not found.");
  return id;
};
/** The post as the viewer is allowed to see it, or a 404 (we never reveal that a hidden post exists). */
const visiblePostOr404 = (viewerId: number, rawId: string) => {
  const post = findVisiblePost(viewerId, idParam(rawId));
  if (!post) throw new HttpError(404, "Post not found.");
  return post;
};

// ----- feed -----
postsRouter.get("/", (req, res) => {
  const me = req.userId!;
  const before = req.query.before ? Number(req.query.before) : null;
  const limit = 10;
  const rows = db
    .prepare(`${POST_SELECT} WHERE ${VISIBLE_POST_SQL} AND (@before IS NULL OR p.id < @before) ORDER BY p.id DESC LIMIT @limit`)
    .all({ me, before, limit: limit + 1 }) as PostRow[];
  res.json({ posts: rows.slice(0, limit).map((r) => serializePost(r, me)), hasMore: rows.length > limit });
});

postsRouter.get("/:id", (req, res) => {
  res.json(serializePost(visiblePostOr404(req.userId!, req.params.id), req.userId!));
});

// ----- create / edit / delete -----
postsRouter.post("/", postUpload.array("media", 4), (req, res) => {
  const me = req.userId!;
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  let data;
  try {
    data = parse(postSchema, req.body);
    if (!data.content && files.length === 0) throw new HttpError(400, "Write something or add a photo or video.");
  } catch (err) {
    validateMediaSafe(files);
    throw err;
  }
  const kinds = validateMedia(files, "post");
  const visibility = data.visibility ?? getUser(me)!.default_post_visibility;

  const create = db.transaction(() => {
    const info = db.prepare("INSERT INTO posts (user_id, content, visibility) VALUES (?, ?, ?)").run(me, data.content, visibility);
    const postId = Number(info.lastInsertRowid);
    files.forEach((f, i) => db.prepare("INSERT INTO post_media (post_id, url, type) VALUES (?, ?, ?)").run(postId, publicUrl(f, "posts"), kinds[i]));
    return postId;
  });
  const postId = create();
  const row = getPostRow(postId)!;

  // Live update for everyone who may see the post (the author already has it from this response)
  emitToAudience(postAudience(row), "post:new", { postId, userId: me }, me);
  res.status(201).json(serializePost(row, me));
});

function validateMediaSafe(files: Express.Multer.File[]) {
  try {
    validateMedia(files, "post");
  } catch {
    /* files are already removed by validateMedia */
  }
  files.forEach((f) => removeUploadedFile(`/uploads/posts/${f.filename}`));
}

postsRouter.patch("/:id", (req, res) => {
  const me = req.userId!;
  const post = getPostRow(idParam(req.params.id));
  if (!post || post.user_id !== me) throw new HttpError(404, "Post not found.");
  const data = parse(postUpdateSchema, req.body);

  const content = data.content ?? post.content;
  const visibility = data.visibility ?? post.visibility;
  const hasMedia = !!db.prepare("SELECT 1 FROM post_media WHERE post_id = ?").get(post.id);
  if (!content && !hasMedia) throw new HttpError(400, "A post needs text or media.");

  const oldAudience = postAudience(post);
  db.prepare("UPDATE posts SET content = ?, visibility = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?").run(content, visibility, post.id);
  const updated = getPostRow(post.id)!;

  // Old and new audience both refresh this post; people who lost access will get a 404 and remove it
  const newAudience = postAudience(updated);
  const userIds = [...new Set([...oldAudience.userIds, ...newAudience.userIds])];
  emitToAudience({ all: oldAudience.all || newAudience.all, userIds }, "post:updated", { postId: post.id }, me);
  res.json(serializePost(updated, me));
});

postsRouter.delete("/:id", (req, res) => {
  const me = req.userId!;
  const post = getPostRow(idParam(req.params.id));
  if (!post || post.user_id !== me) throw new HttpError(404, "Post not found.");
  const audience = postAudience(post);
  const media = db.prepare("SELECT url FROM post_media WHERE post_id = ?").all(post.id) as { url: string }[];
  db.prepare("DELETE FROM posts WHERE id = ?").run(post.id);
  media.forEach((m) => removeUploadedFile(m.url));
  emitToAudience(audience, "post:deleted", { postId: post.id }, me);
  res.status(204).end();
});

// ----- likes -----
postsRouter.post("/:id/like", (req, res) => {
  const me = req.userId!;
  const post = visiblePostOr404(me, req.params.id);
  const info = db.prepare("INSERT OR IGNORE INTO likes (user_id, post_id) VALUES (?, ?)").run(me, post.id);
  if (info.changes > 0) notify(post.user_id, me, "like", post.id);
  const payload = { postId: post.id, like_count: likeCount(post.id) };
  emitToAudience(postAudience(post), "like:update", payload);
  res.json(payload);
});

postsRouter.delete("/:id/like", (req, res) => {
  const me = req.userId!;
  const post = visiblePostOr404(me, req.params.id);
  const info = db.prepare("DELETE FROM likes WHERE user_id = ? AND post_id = ?").run(me, post.id);
  if (info.changes > 0) removeNotification(post.user_id, me, "like", post.id);
  const payload = { postId: post.id, like_count: likeCount(post.id) };
  emitToAudience(postAudience(post), "like:update", payload);
  res.json(payload);
});

// ----- comments -----
postsRouter.get("/:id/comments", (req, res) => {
  const post = visiblePostOr404(req.userId!, req.params.id);
  const rows = db.prepare(`${COMMENT_SELECT} WHERE c.post_id = ? ORDER BY c.id ASC LIMIT 200`).all(post.id) as CommentRow[];
  res.json(rows.map(serializeComment));
});

postsRouter.post("/:id/comments", (req, res) => {
  const me = req.userId!;
  const post = visiblePostOr404(me, req.params.id);
  const data = parse(commentSchema, req.body);
  const info = db.prepare("INSERT INTO comments (user_id, post_id, content) VALUES (?, ?, ?)").run(me, post.id, data.content);
  const comment = serializeComment(db.prepare(`${COMMENT_SELECT} WHERE c.id = ?`).get(info.lastInsertRowid) as CommentRow);
  notify(post.user_id, me, "comment", post.id);
  emitToAudience(postAudience(post), "comment:new", { postId: post.id, comment, comment_count: commentCount(post.id) });
  res.status(201).json(comment);
});

commentsRouter.delete("/:id", (req, res) => {
  const me = req.userId!;
  const row = db
    .prepare("SELECT c.id, c.user_id, c.post_id, p.user_id AS post_owner FROM comments c JOIN posts p ON p.id = c.post_id WHERE c.id = ?")
    .get(idParam(req.params.id)) as { id: number; user_id: number; post_id: number; post_owner: number } | undefined;
  if (!row) throw new HttpError(404, "Comment not found.");
  // The comment's author and the post's owner may delete it
  if (row.user_id !== me && row.post_owner !== me) throw new HttpError(403, "You cannot delete this comment.");
  db.prepare("DELETE FROM comments WHERE id = ?").run(row.id);
  const post = getPostRow(row.post_id)!;
  emitToAudience(postAudience(post), "comment:deleted", { postId: row.post_id, commentId: row.id, comment_count: commentCount(row.post_id) });
  res.status(204).end();
});
