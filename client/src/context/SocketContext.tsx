import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { io, type Socket } from "socket.io-client";
import { getToken } from "../lib/api";
import { useAuth } from "./AuthContext";

export type ConnectionStatus = "connecting" | "connected" | "reconnecting" | "disconnected";

interface SocketCtx {
  socket: Socket | null;
  status: ConnectionStatus;
  onlineIds: Set<number>;
}

const Ctx = createContext<SocketCtx>({ socket: null, status: "disconnected", onlineIds: new Set() });

/** One WebSocket connection (Socket.io) per logged-in user. */
export function SocketProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [socket, setSocket] = useState<Socket | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const [onlineIds, setOnlineIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!userId) return;
    const s = io({ auth: { token: getToken() }, transports: ["websocket"] });
    const refreshPresence = () => s.emit("presence:get", (ids: number[]) => setOnlineIds(new Set(ids)));

    s.on("connect", () => {
      setStatus("connected");
      refreshPresence();
    });
    s.on("disconnect", (reason) => setStatus(reason === "io client disconnect" ? "disconnected" : "reconnecting"));
    s.on("connect_error", () => setStatus("reconnecting"));
    s.io.on("reconnect_attempt", () => setStatus("reconnecting"));
    s.on("presence:update", ({ userId: id, online }: { userId: number; online: boolean }) =>
      setOnlineIds((prev) => {
        const next = new Set(prev);
        if (online) next.add(id);
        else next.delete(id);
        return next;
      })
    );
    s.on("friend:update", refreshPresence);

    setStatus("connecting");
    setSocket(s);
    return () => {
      s.disconnect(); // cleans up the connection and every listener
      setSocket(null);
      setOnlineIds(new Set());
      setStatus("disconnected");
    };
  }, [userId]);

  return <Ctx.Provider value={{ socket, status, onlineIds }}>{children}</Ctx.Provider>;
}

export const useSocket = () => useContext(Ctx);
