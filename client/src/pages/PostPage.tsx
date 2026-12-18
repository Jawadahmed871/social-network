import { SearchX } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import EmptyState from "../components/EmptyState";
import PostCard from "../components/PostCard";
import { PostSkeleton } from "../components/Skeleton";
import { useRealtime } from "../hooks/useRealtime";
import { api } from "../lib/api";
import type { Post } from "../types";

export default function PostPage() {
  const { id } = useParams();
  const [post, setPost] = useState<Post | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");

  useEffect(() => {
    setState("loading");
    api.get<Post>(`/posts/${id}`).then((p) => { setPost(p); setState("ok"); }).catch(() => setState("missing"));
  }, [id]);

  useRealtime<{ postId: number; like_count: number }>("like:update", (e) => setPost((p) => (p && p.id === e.postId ? { ...p, like_count: e.like_count } : p)));
  useRealtime<{ postId: number; comment_count: number }>("comment:new", (e) => setPost((p) => (p && p.id === e.postId ? { ...p, comment_count: e.comment_count } : p)));
  useRealtime<{ postId: number }>("post:deleted", (e) => e.postId === post?.id && setState("missing"));

  if (state === "loading") return <PostSkeleton />;
  if (state === "missing" || !post) return <EmptyState icon={SearchX} title="Post not found" text="It may have been deleted, or you may not have permission to see it." />;
  return <PostCard post={post} onChange={setPost} onDeleted={() => setState("missing")} startOpen />;
}
