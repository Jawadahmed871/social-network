import { Search, UserX, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "../components/Avatar";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import FriendButton from "../components/FriendButton";
import { useDebounce } from "../hooks/useDebounce";
import { useFriends, type FriendItem } from "../hooks/useFriends";
import { usePresence } from "../hooks/usePresence";
import { useRealtime } from "../hooks/useRealtime";
import { api } from "../lib/api";
import { timeAgo } from "../lib/utils";
import type { SearchResult } from "../types";

type Tab = "requests" | "friends" | "find";

export default function FriendsPage() {
  const { friends, received, sent, loading, accept, decline, cancel, unfriend } = useFriends();
  const isOnline = usePresence();
  const [tab, setTab] = useState<Tab>("requests");
  const [query, setQuery] = useState("");
  const debounced = useDebounce(query, 300);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchVersion, setSearchVersion] = useState(0);
  const [toUnfriend, setToUnfriend] = useState<FriendItem | null>(null);

  useEffect(() => {
    const q = debounced.trim();
    if (!q) return setResults([]);
    api.get<SearchResult[]>(`/users/search?q=${encodeURIComponent(q)}`).then(setResults).catch(() => setResults([]));
  }, [debounced, searchVersion]);
  useRealtime("friend:update", () => setSearchVersion((v) => v + 1));

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "requests", label: "Requests", count: received.length },
    { id: "friends", label: "Friends", count: friends.length },
    { id: "find", label: "Find people" },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Friends</h1>
      <div role="tablist" aria-label="Friends sections" className="grid grid-cols-3 gap-1 rounded-xl bg-white p-1 shadow-sm dark:bg-slate-900">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`min-h-[40px] rounded-lg px-2 text-sm font-medium transition ${tab === t.id ? "bg-gradient-to-r from-indigo-500 to-cyan-500 text-white" : "text-slate-600 dark:text-slate-300"}`}>
            {t.label} {t.count !== undefined && <span className="opacity-80">({t.count})</span>}
          </button>
        ))}
      </div>

      {tab === "requests" && (
        <div className="space-y-4">
          <section className="card p-4" aria-label="Received requests">
            <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">Received</h2>
            {loading ? <p className="text-sm text-slate-500">Loading...</p> : received.length === 0 ? <p className="text-sm text-slate-500">No friend requests right now.</p> : (
              <ul className="space-y-3">
                {received.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-3">
                    <Avatar user={r.user} />
                    <div className="min-w-0 flex-1">
                      <Link to={`/profile/${r.user.username}`} className="block truncate font-medium hover:underline">{r.user.display_name}</Link>
                      <span className="text-xs text-slate-500">@{r.user.username} · {timeAgo(r.created_at)}</span>
                    </div>
                    <button className="btn btn-primary" onClick={() => accept(r.id)}>Accept</button>
                    <button className="btn btn-ghost" onClick={() => decline(r.id)}>Decline</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card p-4" aria-label="Sent requests">
            <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">Sent</h2>
            {sent.length === 0 ? <p className="text-sm text-slate-500">You have no pending sent requests.</p> : (
              <ul className="space-y-3">
                {sent.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-3">
                    <Avatar user={r.user} />
                    <div className="min-w-0 flex-1">
                      <Link to={`/profile/${r.user.username}`} className="block truncate font-medium hover:underline">{r.user.display_name}</Link>
                      <span className="text-xs text-slate-500">Sent {timeAgo(r.created_at)}</span>
                    </div>
                    <button className="btn btn-ghost" onClick={() => cancel(r.id)}>Cancel</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {tab === "friends" && (
        friends.length === 0 && !loading ? (
          <EmptyState icon={Users} title="No friends yet" text="Use Find people to send your first friend request." />
        ) : (
          <ul className="card divide-y divide-slate-200 dark:divide-white/10" aria-label="Your friends">
            {friends.map((f) => (
              <li key={f.id} className="flex items-center gap-3 p-4">
                <Avatar user={f} online={isOnline(f.id)} />
                <div className="min-w-0 flex-1">
                  <Link to={`/profile/${f.username}`} className="block truncate font-medium hover:underline">{f.display_name}</Link>
                  <span className="text-xs text-slate-500">@{f.username}{isOnline(f.id) ? " · Online" : ""}</span>
                </div>
                <button className="btn btn-ghost" onClick={() => setToUnfriend(f)}><UserX size={16} /> Unfriend</button>
              </li>
            ))}
          </ul>
        )
      )}

      {tab === "find" && (
        <div className="space-y-4">
          <div className="relative">
            <label htmlFor="find-people" className="sr-only">Search people by name or username</label>
            <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input id="find-people" className="field pl-11" placeholder="Search people by name or username" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
          </div>
          {debounced.trim() && results.length === 0 && <EmptyState icon={Search} title="No people found" text="Try a different name or username." />}
          {results.length > 0 && (
            <ul className="card divide-y divide-slate-200 dark:divide-white/10" aria-label="Search results">
              {results.map((u) => (
                <li key={u.id} className="flex flex-wrap items-center gap-3 p-4">
                  <Avatar user={u} />
                  <div className="min-w-0 flex-1">
                    <Link to={`/profile/${u.username}`} className="block truncate font-medium hover:underline">{u.display_name}</Link>
                    <span className="text-xs text-slate-500">@{u.username}</span>
                  </div>
                  <FriendButton userId={u.id} name={u.display_name} state={u.state} requestId={u.requestId} acceptsRequests={u.accepts_requests} onChanged={() => setSearchVersion((v) => v + 1)} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <ConfirmDialog open={!!toUnfriend} title={`Unfriend ${toUnfriend?.display_name ?? ""}?`} message="You will no longer see each other's friends-only posts." confirmLabel="Unfriend" onConfirm={() => { if (toUnfriend) unfriend(toUnfriend.id); setToUnfriend(null); }} onCancel={() => setToUnfriend(null)} />
    </div>
  );
}
