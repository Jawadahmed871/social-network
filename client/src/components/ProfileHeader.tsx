import { Calendar, Lock, Settings as SettingsIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { usePresence } from "../hooks/usePresence";
import type { Profile } from "../types";
import Avatar from "./Avatar";
import FriendButton from "./FriendButton";

export default function ProfileHeader({ profile, onChanged }: { profile: Profile; onChanged: () => void }) {
  const isOnline = usePresence();
  const joined = profile.created_at ? new Date(profile.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" }) : null;

  return (
    <section className="card overflow-hidden" aria-label="Profile">
      <div className="h-36 bg-gradient-to-r from-indigo-500 to-cyan-500 sm:h-48">
        {profile.cover_url && <img src={profile.cover_url} alt={`Cover photo of ${profile.display_name}`} className="h-full w-full object-cover" />}
      </div>
      <div className="px-4 pb-4 sm:px-6">
        <div className="-mt-12 flex flex-wrap items-end justify-between gap-3">
          <div className="rounded-full border-4 border-white dark:border-slate-900">
            <Avatar user={profile} size={96} online={profile.friend_state === "friends" && isOnline(profile.id)} />
          </div>
          <div className="pb-1">
            {profile.friend_state === "self" ? (
              <Link to="/settings" className="btn btn-ghost"><SettingsIcon size={16} /> Edit profile</Link>
            ) : (
              <FriendButton userId={profile.id} name={profile.display_name} state={profile.friend_state} requestId={profile.request_id} acceptsRequests={profile.accepts_requests} onChanged={onChanged} />
            )}
          </div>
        </div>
        <h1 className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">{profile.display_name}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">@{profile.username}</p>

        {profile.restricted ? (
          <p className="mt-4 flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-3 text-sm dark:bg-white/5"><Lock size={16} /> This profile is private. Become friends to see their posts and details.</p>
        ) : (
          <>
            {profile.bio && <p className="mt-3 whitespace-pre-wrap break-words">{profile.bio}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate-600 dark:text-slate-400">
              <span><strong className="text-slate-900 dark:text-white">{profile.post_count ?? 0}</strong> posts</span>
              <span><strong className="text-slate-900 dark:text-white">{profile.friend_count ?? "-"}</strong> friends</span>
              {joined && <span className="inline-flex items-center gap-1"><Calendar size={14} /> Joined {joined}</span>}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
