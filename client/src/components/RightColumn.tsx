import { Check, UserPlus, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useToast } from "../context/ToastContext";
import { useFriends } from "../hooks/useFriends";
import { useRealtime } from "../hooks/useRealtime";
import { api, errorMessage } from "../lib/api";
import type { UserSummary } from "../types";
import Avatar from "./Avatar";

export default function RightColumn() {
  const { received, accept, decline } = useFriends();
  const { showToast } = useToast();
  const [suggestions, setSuggestions] = useState<UserSummary[]>([]);

  const loadSuggestions = useCallback(() => {
    api.get<UserSummary[]>("/users/suggestions").then(setSuggestions).catch(() => undefined);
  }, []);
  useEffect(loadSuggestions, [loadSuggestions]);
  useRealtime("friend:update", loadSuggestions);

  const add = async (u: UserSummary) => {
    try {
      await api.post("/friends/requests", { userId: u.id });
      showToast(`Friend request sent to ${u.display_name}`);
      setSuggestions((prev) => prev.filter((s) => s.id !== u.id));
    } catch (e) {
      showToast(errorMessage(e), "error");
    }
  };

  return (
    <aside className="sticky top-20 hidden space-y-4 xl:block" aria-label="Friend requests and suggestions">
      <section className="card p-4">
        <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">Friend requests {received.length > 0 && <span className="text-rose-600">({received.length})</span>}</h2>
        {received.length === 0 && <p className="text-sm text-slate-500">No pending requests.</p>}
        <ul className="space-y-3">
          {received.slice(0, 4).map((r) => (
            <li key={r.id} className="flex items-center gap-3">
              <Avatar user={r.user} size={36} />
              <Link to={`/profile/${r.user.username}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:underline">{r.user.display_name}</Link>
              <button className="icon-btn !h-9 !w-9 bg-indigo-500 !text-white hover:!bg-indigo-600" onClick={() => accept(r.id)} aria-label={`Accept request from ${r.user.display_name}`}><Check size={16} /></button>
              <button className="icon-btn !h-9 !w-9" onClick={() => decline(r.id)} aria-label={`Decline request from ${r.user.display_name}`}><X size={16} /></button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card p-4">
        <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">People you may know</h2>
        {suggestions.length === 0 && <p className="text-sm text-slate-500">No suggestions right now.</p>}
        <ul className="space-y-3">
          {suggestions.map((u) => (
            <li key={u.id} className="flex items-center gap-3">
              <Avatar user={u} size={36} />
              <Link to={`/profile/${u.username}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:underline">{u.display_name}</Link>
              <button className="icon-btn !h-9 !w-9" onClick={() => add(u)} aria-label={`Add ${u.display_name} as a friend`}><UserPlus size={17} /></button>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}
