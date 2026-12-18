import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { verifyToken } from "./auth";
import { db } from "./db";
import { friendIds } from "./privacy";

let io: Server | null = null;
const online = new Map<number, number>(); // user id -> number of open sockets

export const userRoom = (id: number) => `user:${id}`;

const showsOnline = (id: number) => !!(db.prepare("SELECT show_online FROM users WHERE id = ?").get(id) as { show_online: number } | undefined)?.show_online;

export const isOnline = (id: number) => online.has(id) && showsOnline(id);

export function emitToUsers(userIds: number[], event: string, payload: unknown) {
  if (!io || userIds.length === 0) return; // an empty room list would mean "everyone" in socket.io
  io.to(userIds.map(userRoom)).emit(event, payload);
}

export function emitToAudience(audience: { all: boolean; userIds: number[] }, event: string, payload: unknown, exceptUserId?: number) {
  if (!io) return;
  let target = audience.all ? io.to("authed") : io.to(audience.userIds.map(userRoom));
  if (exceptUserId) target = target.except(userRoom(exceptUserId));
  target.emit(event, payload);
}

export function disconnectUser(id: number) {
  io?.in(userRoom(id)).disconnectSockets(true);
}

/** Tell a user's friends whether this user is online right now. */
export function broadcastPresence(userId: number) {
  emitToUsers(friendIds(userId), "presence:update", { userId, online: isOnline(userId) });
}

export function initRealtime(httpServer: HttpServer) {
  io = new Server(httpServer, { serveClient: false });

  io.use((socket, next) => {
    const token = typeof socket.handshake.auth?.token === "string" ? socket.handshake.auth.token : undefined;
    const id = verifyToken(token);
    if (!id) return next(new Error("unauthorized"));
    socket.data.userId = id;
    next();
  });

  io.on("connection", (socket) => {
    const id = socket.data.userId as number;
    socket.join([userRoom(id), "authed"]);

    const count = (online.get(id) ?? 0) + 1;
    online.set(id, count);
    if (count === 1) broadcastPresence(id);

    // The client asks for the list of friends who are online
    socket.on("presence:get", (ack?: (ids: number[]) => void) => {
      if (typeof ack === "function") ack(friendIds(id).filter(isOnline));
    });

    socket.on("disconnect", () => {
      const left = (online.get(id) ?? 1) - 1;
      if (left <= 0) {
        online.delete(id);
        broadcastPresence(id);
      } else {
        online.set(id, left);
      }
    });
  });

  return io;
}
