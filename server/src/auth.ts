import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "./config";
import { db } from "./db";
import { HttpError } from "./errors";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: number;
    }
  }
}

export const signToken = (userId: number) => jwt.sign({ sub: String(userId) }, JWT_SECRET, { expiresIn: "7d" });

/** Returns the user id for a valid token, or null. */
export function verifyToken(token: string | undefined): number | null {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { sub?: string };
    const id = Number(payload.sub);
    if (!Number.isInteger(id)) return null;
    return db.prepare("SELECT 1 FROM users WHERE id = ?").get(id) ? id : null;
  } catch {
    return null;
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const id = verifyToken(header?.startsWith("Bearer ") ? header.slice(7) : undefined);
  if (!id) throw new HttpError(401, "Please log in again.");
  req.userId = id;
  next();
}
