import { useSocket } from "../context/SocketContext";

/** Tells whether a friend is online right now (the server only reports friends who share their status). */
export function usePresence() {
  const { onlineIds } = useSocket();
  return (userId: number) => onlineIds.has(userId);
}
