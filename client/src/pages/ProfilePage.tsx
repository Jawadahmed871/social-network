import { Lock, Newspaper, SearchX } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Avatar from "../components/Avatar";
import EmptyState from "../components/EmptyState";
import PostCard from "../components/PostCard";
import PostComposer from "../components/PostComposer";
import ProfileHeader from "../components/ProfileHeader";
import { FeedSkeleton } from "../components/Skeleton";
import { usePosts } from "../hooks/usePosts";
import { usePresence } from "../hooks/usePresence";
import { useRealtime } from "../hooks/useRealtime";
import { api } from "../lib/api";
import type { PostsPage, Profile, UserSummary } from "../types";

function FriendsPreview({ profile }: { profile: Profile }) {
  const [friends, setFriends] = useState<UserSummary[]>([]);
  const isOnline = usePresence();

  const load = useCallback(() => {
    if (profile.friends_visible) api.get<UserSummary[]>(`/users/${profile.username}/friends`).then(setFriends).catch(() => setFriends([]));
  }, [profile.username, profile.friends_visible]);
  useEffect(load, [load]);
  useRealtime("friend:update", load);

  if (!profile.friends_visible) {
    return <p className="card flex items-center gap-2 p-4 text-sm text-slate-500"><Lock size={16} /> {profile.display_name}'s friends list is private.</p>;
  }
  return (
    <section className="card p-4" aria-label="Friends">
      <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">Friends ({friends.length})</h2>
      {friends.length === 0 ? (
        <p className="text-sm text-slate-500">No friends to show yet.</p>
      ) : (
        <ul className="flex flex-wrap gap-4">
          {friends.slice(0, 12).map((f) => (
            <li key={f.id}>
              <Link to={`/profile/${f.username}`} className="flex w-16 flex-col items-center gap-1 text-center text-xs hover:underline">
                <Avatar user={f} size={48} online={isOnline(f.id)} />
                <span className="w-full truncate">{f.display_name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function ProfilePage() {
  const { username = "" } = useParams();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");

  const load = useCallback(() => {
    api.get<Profile>(`/users/${username}`).then((p) => { setProfile(p); setState("ok"); }).catch(() => setState("missing"));
  }, [username]);

  useEffect(() => {
    setState("loading");
    load();
  }, [load]);
  useRealtime("friend:update", load);

  const fetcher = useCallback((before: number | null) => api.get<PostsPage>(`/users/${username}/posts${before ? `?before=${before}` : ""}`), [username]);
  const feed = usePosts(fetcher, username);

  if (state === "loading") return <FeedSkeleton />;
  if (state === "missing" || !profile) return <EmptyState icon={SearchX} title="User not found" text="Check the username and try again." />;

  return (
    <div className="space-y-4">
      <ProfileHeader profile={profile} onChanged={() => { load(); feed.reload(); }} />
      {!profile.restricted && (
        <>
          <FriendsPreview profile={profile} />
          {profile.friend_state === "self" && <PostComposer onPosted={(p) => { feed.addPost(p); load(); }} />}
          {feed.loading ? (
            <FeedSkeleton />
          ) : feed.posts.length === 0 ? (
            <EmptyState icon={Newspaper} title="No posts yet" text={profile.friend_state === "self" ? "Share your first post above." : "There are no posts you can see here."} />
          ) : (
            <>
              {feed.posts.map((p) => <PostCard key={p.id} post={p} onChange={feed.replacePost} onDeleted={(id) => { feed.removePost(id); load(); }} />)}
              {feed.hasMore && <button className="btn btn-ghost w-full" onClick={feed.loadMore} disabled={feed.loadingMore}>{feed.loadingMore ? "Loading..." : "Load more"}</button>}
            </>
          )}
        </>
      )}
    </div>
  );
}
