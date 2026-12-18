import { Bell } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { notificationText, useNotifications } from "../context/NotificationContext";
import { timeAgo } from "../lib/utils";
import type { Notification } from "../types";
import Avatar from "./Avatar";

export const notificationLink = (n: Notification) => (n.post_id ? `/post/${n.post_id}` : `/profile/${n.actor.username}`);

export default function NotificationBell() {
  const { notifications, unread, markRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const openNotification = (n: Notification) => {
    setOpen(false);
    if (!n.read) markRead(n.id);
    navigate(notificationLink(n));
  };

  return (
    <div className="relative" ref={ref}>
      <button className="icon-btn relative" onClick={() => setOpen((o) => !o)} aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} aria-haspopup="true" aria-expanded={open}>
        <Bell size={20} />
        {unread > 0 && (
          <span data-testid="unread-badge" className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 max-w-[92vw] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-white/10">
            <h2 className="font-semibold text-slate-900 dark:text-white">Notifications</h2>
            <Link to="/notifications" onClick={() => setOpen(false)} className="text-sm text-indigo-600 hover:underline dark:text-cyan-300">See all</Link>
          </div>
          {notifications.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">You have no notifications yet.</p>
          ) : (
            <ul>
              {notifications.slice(0, 5).map((n) => (
                <li key={n.id}>
                  <button onClick={() => openNotification(n)} className={`flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-100 dark:hover:bg-white/5 ${n.read ? "" : "bg-indigo-50 dark:bg-indigo-500/10"}`}>
                    <Avatar user={n.actor} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-slate-800 dark:text-slate-100">{notificationText(n)}</span>
                      <span className="text-xs text-slate-500">{timeAgo(n.created_at)}</span>
                    </span>
                    {!n.read && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-indigo-500" aria-label="Unread" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
