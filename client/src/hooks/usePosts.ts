import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "../lib/api";
import type { Post, PostsPage } from "../types";
import { useRealtime } from "./useRealtime";

type Fetcher = (before: number | null) => Promise<PostsPage>;

/**
 * Loads a list of posts with "load more" and keeps it up to date with live WebSocket events
 * (likes, comments, edits, deletes and - for the home feed - new posts).
 */
export function usePosts(fetcher: Fetcher, key: string, watchNew = false) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingNew, setPendingNew] = useState(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await fetcherRef.current(null);
      setPosts(page.posts);
      setHasMore(page.hasMore);
      setPendingNew(0);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [key, load]);

  const loadMore = async () => {
    const last = posts[posts.length - 1];
    if (!last || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetcherRef.current(last.id);
      setPosts((prev) => [...prev, ...page.posts.filter((p) => !prev.some((x) => x.id === p.id))]);
      setHasMore(page.hasMore);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoadingMore(false);
    }
  };

  const addPost = (post: Post) => setPosts((prev) => [post, ...prev.filter((p) => p.id !== post.id)]);
  const replacePost = (post: Post) => setPosts((prev) => prev.map((p) => (p.id === post.id ? post : p)));
  const removePost = useCallback((id: number) => setPosts((prev) => prev.filter((p) => p.id !== id)), []);

  // ----- live updates -----
  useRealtime("post:new", () => watchNew && setPendingNew((n) => n + 1));
  useRealtime<{ postId: number }>("post:deleted", ({ postId }) => removePost(postId));
  useRealtime<{ postId: number }>("post:updated", async ({ postId }) => {
    try {
      const fresh = await api.get<Post>(`/posts/${postId}`);
      setPosts((prev) => prev.map((p) => (p.id === postId ? fresh : p)));
    } catch {
      removePost(postId); // the post is no longer visible to this user
    }
  });
  useRealtime<{ postId: number; like_count: number }>("like:update", ({ postId, like_count }) =>
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, like_count } : p)))
  );
  useRealtime<{ postId: number; comment_count: number }>("comment:new", ({ postId, comment_count }) =>
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, comment_count } : p)))
  );
  useRealtime<{ postId: number; comment_count: number }>("comment:deleted", ({ postId, comment_count }) =>
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, comment_count } : p)))
  );

  return { posts, loading, loadingMore, hasMore, error, pendingNew, reload: load, loadMore, addPost, replacePost, removePost };
}
