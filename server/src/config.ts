import path from "node:path";

const isProd = process.env.NODE_ENV === "production";

export const PORT = Number(process.env.PORT ?? 4000);

if (isProd && !process.env.JWT_SECRET) throw new Error("JWT_SECRET must be set in production");
export const JWT_SECRET = process.env.JWT_SECRET ?? "dev-only-secret-change-me";

export const DATA_DIR = process.env.DATA_DIR ?? path.resolve(process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
export const AUTH_RATE_LIMIT = Number(process.env.RATE_LIMIT_AUTH ?? 30);
