import { Router } from "express";
import bcrypt from "bcryptjs";
import { requireAuth, signToken } from "../auth";
import { db, getUser, type UserRow } from "../db";
import { HttpError, parse } from "../errors";
import { disconnectUser } from "../realtime";
import { serializeMe } from "../serializers";
import { removeUploadedFile } from "../upload";
import { deleteAccountSchema, loginSchema, passwordChangeSchema, registerSchema } from "../validation";

const router = Router();

router.post("/register", (req, res) => {
  const data = parse(registerSchema, req.body);
  if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(data.email)) throw new HttpError(409, "This email is already registered.");
  if (db.prepare("SELECT 1 FROM users WHERE username = ?").get(data.username)) throw new HttpError(409, "This username is taken.");

  const hash = bcrypt.hashSync(data.password, 10);
  const info = db
    .prepare("INSERT INTO users (email, username, password_hash, display_name) VALUES (?, ?, ?, ?)")
    .run(data.email, data.username, hash, data.display_name);
  const user = getUser(Number(info.lastInsertRowid))!;
  res.status(201).json({ token: signToken(user.id), user: serializeMe(user) });
});

router.post("/login", (req, res) => {
  const data = parse(loginSchema, req.body);
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(data.email) as UserRow | undefined;
  // Same message for a wrong email and a wrong password
  if (!user || !bcrypt.compareSync(data.password, user.password_hash)) throw new HttpError(401, "Invalid email or password.");
  res.json({ token: signToken(user.id), user: serializeMe(user) });
});

router.get("/me", requireAuth, (req, res) => {
  res.json(serializeMe(getUser(req.userId!)!));
});

router.post("/change-password", requireAuth, (req, res) => {
  const data = parse(passwordChangeSchema, req.body);
  const user = getUser(req.userId!)!;
  if (!bcrypt.compareSync(data.current_password, user.password_hash)) throw new HttpError(400, "Your current password is incorrect.");
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(bcrypt.hashSync(data.new_password, 10), user.id);
  res.json({ ok: true });
});

router.delete("/account", requireAuth, (req, res) => {
  const data = parse(deleteAccountSchema, req.body);
  const user = getUser(req.userId!)!;
  if (!bcrypt.compareSync(data.password, user.password_hash)) throw new HttpError(400, "Your password is incorrect.");

  const media = db.prepare("SELECT m.url FROM post_media m JOIN posts p ON p.id = m.post_id WHERE p.user_id = ?").all(user.id) as { url: string }[];
  media.forEach((m) => removeUploadedFile(m.url));
  removeUploadedFile(user.avatar_url);
  removeUploadedFile(user.cover_url);

  db.prepare("DELETE FROM users WHERE id = ?").run(user.id); // related rows are removed by ON DELETE CASCADE
  disconnectUser(user.id);
  res.status(204).end();
});

export default router;
