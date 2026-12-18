import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import type { Notification } from "../types";
import { useAuth } from "./AuthContext";
import { useToast } from "./ToastContext";
import { useRealtime } from "../hooks/useRealtime";

export const notificationText = (n: Notification) => {
  const name = n.actor.display_name;
  switch (n.type) {
    case "like": return `${name} liked your post`;
    case "comment": return `${name} commented on your post`;
    case "friend_request": return `${name} sent you a friend request`;
    case "friend_accept": return `${name} accepted your friend request`;
  }
};

interface NotificationCtx {
  notifications: Notification[];
  unread: number;
  markRead: (id: number) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const Ctx = createContext<NotificationCtx | null>(null);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);

  const load = useCallback(async () => {
    try {
      const data = await api.get<{ notifications: Notification[]; unread: number }>("/notifications");
      setNotifications(data.notifications);
      setUnread(data.unread);
    } catch {
      /* the bell simply stays empty */
    }
  }, []);

  useEffect(() => {
    if (user) load();
    else {
      setNotifications([]);
      setUnread(0);
    }
  }, [user?.id, load]); // eslint-disable-line react-hooks/exhaustive-deps

  useRealtime<{ notification: Notification; unread: number }>("notification:new", ({ notification, unread: count }) => {
    setNotifications((prev) => [notification, ...prev.filter((n) => n.id !== notification.id)]);
    setUnread(count);
    showToast(notificationText(notification), "info");
  });
  useRealtime("notification:sync", load);

  const markRead = async (id: number) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    const data = await api.post<{ unread: number }>(`/notifications/${id}/read`);
    setUnread(data.unread);
  };

  const markAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnread(0);
    await api.post("/notifications/read-all");
  };

  return <Ctx.Provider value={{ notifications, unread, markRead, markAllRead }}>{children}</Ctx.Provider>;
}

export const useNotifications = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useNotifications must be used inside NotificationProvider");
  return ctx;
};
