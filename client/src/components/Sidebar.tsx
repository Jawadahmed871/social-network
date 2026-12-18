import { Bell, Home, Settings, User, Users } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { useFriends } from "../hooks/useFriends";
import { joinClasses } from "../lib/utils";

/** Navigation links: left column on desktop, tab bar at the bottom on mobile. */
export function useNavItems() {
  const { user } = useAuth();
  const { unread } = useNotifications();
  const { received } = useFriends();
  return [
    { to: "/", label: "Home", icon: Home, badge: 0, end: true },
    { to: "/friends", label: "Friends", icon: Users, badge: received.length, end: false },
    { to: "/notifications", label: "Alerts", icon: Bell, badge: unread, end: false },
    { to: `/profile/${user?.username}`, label: "Profile", icon: User, badge: 0, end: false },
    { to: "/settings", label: "Settings", icon: Settings, badge: 0, end: false },
  ];
}

export function Sidebar() {
  const items = useNavItems();
  return (
    <nav aria-label="Main" className="card sticky top-20 hidden p-2 lg:block">
      {items.map(({ to, label, icon: Icon, badge, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => joinClasses("flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition", isActive ? "bg-gradient-to-r from-indigo-500/15 to-cyan-500/15 text-indigo-700 dark:text-cyan-300" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5")}>
          <Icon size={20} /> <span className="flex-1">{label === "Alerts" ? "Notifications" : label}</span>
          {badge > 0 && <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">{badge}</span>}
        </NavLink>
      ))}
    </nav>
  );
}

export function MobileTabBar() {
  const items = useNavItems();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-white/10 dark:bg-slate-900/95 lg:hidden">
      {items.map(({ to, label, icon: Icon, badge, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => joinClasses("relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium", isActive ? "text-indigo-600 dark:text-cyan-300" : "text-slate-500 dark:text-slate-400")}>
          <Icon size={22} />
          {label}
          {badge > 0 && <span className="absolute right-[22%] top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">{badge}</span>}
        </NavLink>
      ))}
    </nav>
  );
}
