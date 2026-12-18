import { Bell, CheckCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Avatar from "../components/Avatar";
import EmptyState from "../components/EmptyState";
import { notificationLink } from "../components/NotificationBell";
import { notificationText, useNotifications } from "../context/NotificationContext";
import { timeAgo } from "../lib/utils";
import type { Notification } from "../types";

export default function NotificationsPage() {
  const { notifications, unread, markRead, markAllRead } = useNotifications();
  const navigate = useNavigate();

  const open = (n: Notification) => {
    if (!n.read) markRead(n.id);
    navigate(notificationLink(n));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Notifications</h1>
        <button className="btn btn-ghost" onClick={markAllRead} disabled={unread === 0}><CheckCheck size={16} /> Mark all as read</button>
      </div>

      {notifications.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications yet" text="When people like, comment or send you a friend request, you will see it here." />
      ) : (
        <ul className="card divide-y divide-slate-200 overflow-hidden dark:divide-white/10" aria-label="Notifications">
          {notifications.map((n) => (
            <li key={n.id} className={`flex items-center gap-3 p-4 ${n.read ? "" : "bg-indigo-50 dark:bg-indigo-500/10"}`}>
              <button onClick={() => open(n)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <Avatar user={n.actor} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-slate-800 dark:text-slate-100">{notificationText(n)}</span>
                  <span className="text-xs text-slate-500">{timeAgo(n.created_at)}</span>
                </span>
              </button>
              {!n.read && <button className="btn btn-ghost !min-h-[36px]" onClick={() => markRead(n.id)} aria-label="Mark as read">Mark read</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
