import { useEffect, useRef } from "react";
import { useSocket } from "../context/SocketContext";

/** Subscribes to a WebSocket event and removes the listener when the component unmounts. */
export function useRealtime<T = unknown>(event: string, handler: (payload: T) => void) {
  const { socket } = useSocket();
  const latest = useRef(handler);
  latest.current = handler;

  useEffect(() => {
    if (!socket) return;
    const listener = (payload: T) => latest.current(payload);
    socket.on(event, listener);
    return () => {
      socket.off(event, listener);
    };
  }, [socket, event]);
}
