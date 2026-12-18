import { Globe, LogOut, Moon, Settings, Sun, User } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import Avatar from "./Avatar";
import ConnectionStatus from "./ConnectionStatus";
import NotificationBell from "./NotificationBell";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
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

  if (!user) return null;
  const item = "flex min-h-[40px] w-full items-center gap-2 rounded-lg px-3 text-sm hover:bg-slate-100 dark:hover:bg-white/10";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-white/10 dark:bg-slate-900/90">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-white"><Globe size={18} /></span>
          ConnectSphere
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <ConnectionStatus />
          <button className="icon-btn" onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
            {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <NotificationBell />
          <div className="relative" ref={ref}>
            <button onClick={() => setOpen((o) => !o)} className="rounded-full" aria-label="Account menu" aria-haspopup="menu" aria-expanded={open}>
              <Avatar user={user} size={36} />
            </button>
            {open && (
              <div role="menu" className="absolute right-0 z-40 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-slate-800">
                <p className="truncate px-3 py-1.5 text-sm font-semibold text-slate-900 dark:text-white">{user.display_name}</p>
                <button role="menuitem" className={item} onClick={() => { setOpen(false); navigate(`/profile/${user.username}`); }}><User size={16} /> My profile</button>
                <button role="menuitem" className={item} onClick={() => { setOpen(false); navigate("/settings"); }}><Settings size={16} /> Settings</button>
                <button role="menuitem" className={`${item} text-rose-600 dark:text-rose-400`} onClick={logout}><LogOut size={16} /> Log out</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
