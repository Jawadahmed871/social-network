import express, { type NextFunction, type Request, type Response } from "express";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import multer from "multer";
import { AUTH_RATE_LIMIT, PORT, UPLOAD_DIR } from "./config";
import { HttpError } from "./errors";
import { initRealtime } from "./realtime";
import authRouter from "./routes/auth";
import friendsRouter from "./routes/friends";
import notificationsRouter from "./routes/notifications";
import { commentsRouter, postsRouter } from "./routes/posts";
import usersRouter from "./routes/users";

const app = express();
const server = http.createServer(app);
initRealtime(server);

app.disable("x-powered-by");
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "same-site" },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "blob:"],
        mediaSrc: ["'self'", "blob:"],
        connectSrc: ["'self'", "ws:", "wss:"],
        styleSrc: ["'self'", "'unsafe-inline'"],
      },
    },
  })
);
app.use(express.json({ limit: "100kb" }));

// Rate limits: stricter for login and signup
app.use("/api/auth/login", rateLimit({ windowMs: 15 * 60 * 1000, limit: AUTH_RATE_LIMIT, standardHeaders: true, legacyHeaders: false, message: { error: "Too many attempts. Try again later." } }));
app.use("/api/auth/register", rateLimit({ windowMs: 15 * 60 * 1000, limit: AUTH_RATE_LIMIT, standardHeaders: true, legacyHeaders: false, message: { error: "Too many attempts. Try again later." } }));
app.use("/api", rateLimit({ windowMs: 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false, message: { error: "Too many requests. Slow down." } }));

app.use("/uploads", express.static(UPLOAD_DIR, { maxAge: "7d", index: false }));

app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api/posts", postsRouter);
app.use("/api/comments", commentsRouter);
app.use("/api/friends", friendsRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api", (_req, _res, next) => next(new HttpError(404, "Not found.")));

// In production the server also serves the built React app
const here = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(here, "../../client/dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("*", (_req, res) => res.sendFile(path.join(clientDist, "index.html")));
}

// Error handler: validation errors, upload errors and unexpected errors
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err instanceof multer.MulterError) {
    const message = err.code === "LIMIT_FILE_SIZE" ? "File is too large (images 5 MB, videos 20 MB)." : err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE" ? "You can add up to 4 images or 1 video." : "Upload failed.";
    return res.status(400).json({ error: message });
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server." });
});

server.listen(PORT, () => console.log(`ConnectSphere server running on http://localhost:${PORT}`));
