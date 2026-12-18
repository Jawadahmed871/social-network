import { Newspaper, RefreshCw } from "lucide-react";
import { useCallback } from "react";
import EmptyState from "../components/EmptyState";
import PostCard from "../components/PostCard";
import PostComposer from "../components/PostComposer";
import { FeedSkeleton } from "../components/Skeleton";
import { usePosts } from "../hooks/usePosts";
import { api } from "../lib/api";
import type { PostsPage } from "../types";

export default function HomePage() {
  const fetcher = useCallback((before: number | null) => api.get<PostsPage>(`/posts${before ? `?before=${before}` : ""}`), []);
  const feed = usePosts(fetcher, "home", true);

  return (
    <div className="space-y-4">
      <PostComposer onPosted={feed.addPost} />

      {feed.pendingNew > 0 && (
        <button onClick={() => { feed.reload(); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="btn btn-primary w-full" data-testid="new-posts-banner">
          <RefreshCw size={16} /> {feed.pendingNew} new {feed.pendingNew === 1 ? "post" : "posts"}. Click to show
        </button>
      )}

      {feed.loading ? (
        <FeedSkeleton />
      ) : feed.error ? (
        <div className="card p-6 text-center" role="alert">
          <p className="text-rose-600">{feed.error}</p>
          <button className="btn btn-ghost mt-3" onClick={feed.reload}>Try again</button>
        </div>
      ) : feed.posts.length === 0 ? (
        <EmptyState icon={Newspaper} title="No posts yet" text="Add friends or create your first post." />
      ) : (
        <>
          {feed.posts.map((p) => <PostCard key={p.id} post={p} onChange={feed.replacePost} onDeleted={feed.removePost} />)}
          {feed.hasMore && <button className="btn btn-ghost w-full" onClick={feed.loadMore} disabled={feed.loadingMore}>{feed.loadingMore ? "Loading..." : "Load more"}</button>}
        </>
      )}
    </div>
  );
}
