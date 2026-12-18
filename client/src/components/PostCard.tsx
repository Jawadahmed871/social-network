import { Heart, MessageCircle, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { usePresence } from "../hooks/usePresence";
import { api, errorMessage } from "../lib/api";
import { timeAgo } from "../lib/utils";
import type { Post, Visibility } from "../types";
import Avatar from "./Avatar";
import CommentList from "./CommentList";
import ConfirmDialog from "./ConfirmDialog";
import MediaGallery from "./MediaGallery";
import { visibilityIcon, visibilityLabel } from "./PostComposer";

interface Props {
  post: Post;
  onChange: (post: Post) => void;
  onDeleted: (id: number) => void;
  startOpen?: boolean;
}

export default function PostCard({ post, onChange, onDeleted, startOpen = false }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isOnline = usePresence();
  const [showComments, setShowComments] = useState(startOpen);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.content);
  const [draftVisibility, setDraftVisibility] = useState<Visibility>(post.visibility);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const mine = user?.id === post.user.id;
  const VisIcon = visibilityIcon[post.visibility];

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenuOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  // Like with optimistic UI: the heart changes at once and is reverted if the server refuses
  const toggleLike = async () => {
    const wasLiked = post.liked;
    onChange({ ...post, liked: !wasLiked, like_count: post.like_count + (wasLiked ? -1 : 1) });
    try {
      if (wasLiked) await api.del(`/posts/${post.id}/like`);
      else await api.post(`/posts/${post.id}/like`);
    } catch (e) {
      onChange({ ...post, liked: wasLiked, like_count: post.like_count });
      showToast(errorMessage(e), "error");
    }
  };

  const save = async () => {
    try {
      const updated = await api.patch<Post>(`/posts/${post.id}`, { content: draft.trim(), visibility: draftVisibility });
      onChange(updated);
      setEditing(false);
      showToast("Post updated");
    } catch (e) {
      showToast(errorMessage(e), "error");
    }
  };

  const remove = async () => {
    try {
      await api.del(`/posts/${post.id}`);
      onDeleted(post.id);
      showToast("Post deleted");
    } catch (e) {
      showToast(errorMessage(e), "error");
    }
    setConfirmDelete(false);
  };

  return (
    <article className="card p-4" aria-label={`Post by ${post.user.display_name}`}>
      <header className="flex items-start gap-3">
        <Link to={`/profile/${post.user.username}`} aria-label={`Open ${post.user.display_name}'s profile`}>
          <Avatar user={post.user} online={!mine && isOnline(post.user.id)} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link to={`/profile/${post.user.username}`} className="block truncate font-semibold text-slate-900 hover:underline dark:text-white">{post.user.display_name}</Link>
          <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Link to={`/post/${post.id}`} className="hover:underline">{timeAgo(post.created_at)}</Link>
            {post.updated_at !== post.created_at && <span>(edited)</span>}
            <span aria-hidden="true">·</span>
            <VisIcon size={12} aria-hidden="true" /> <span>{visibilityLabel[post.visibility]}</span>
          </p>
        </div>
        {mine && (
          <div className="relative" ref={menuRef}>
            <button className="icon-btn" onClick={() => setMenuOpen((o) => !o)} aria-label="Post options" aria-haspopup="menu" aria-expanded={menuOpen}><MoreHorizontal size={20} /></button>
            {menuOpen && (
              <div role="menu" className="absolute right-0 z-20 mt-1 w-40 rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-white/10 dark:bg-slate-800">
                <button role="menuitem" className="flex min-h-[40px] w-full items-center gap-2 rounded-lg px-3 text-sm hover:bg-slate-100 dark:hover:bg-white/10" onClick={() => { setMenuOpen(false); setDraft(post.content); setDraftVisibility(post.visibility); setEditing(true); }}><Pencil size={15} /> Edit</button>
                <button role="menuitem" className="flex min-h-[40px] w-full items-center gap-2 rounded-lg px-3 text-sm text-rose-600 hover:bg-slate-100 dark:text-rose-400 dark:hover:bg-white/10" onClick={() => { setMenuOpen(false); setConfirmDelete(true); }}><Trash2 size={15} /> Delete</button>
              </div>
            )}
          </div>
        )}
      </header>

      {editing ? (
        <div className="mt-3 space-y-2">
          <label htmlFor={`edit-${post.id}`} className="sr-only">Edit post text</label>
          <textarea id={`edit-${post.id}`} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} rows={3} className="field resize-none py-3" />
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={`vis-${post.id}`} className="sr-only">Who can see this post</label>
            <select id={`vis-${post.id}`} value={draftVisibility} onChange={(e) => setDraftVisibility(e.target.value as Visibility)} className="field !min-h-[40px] !w-auto !py-0">
              {(Object.keys(visibilityLabel) as Visibility[]).map((v) => <option key={v} value={v}>{visibilityLabel[v]}</option>)}
            </select>
            <div className="flex gap-2">
              <button className="btn btn-ghost" onClick={() => setEditing(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={save} disabled={!draft.trim() && post.media.length === 0}>Save</button>
            </div>
          </div>
        </div>
      ) : (
        post.content && <p className="mt-3 whitespace-pre-wrap break-words">{post.content}</p>
      )}

      <MediaGallery media={post.media} author={post.user.display_name} />

      <footer className="mt-3 flex items-center gap-2 border-t border-slate-200 pt-2 dark:border-white/10">
        <button onClick={toggleLike} className={`btn btn-ghost !border-0 ${post.liked ? "!text-rose-500" : ""}`} aria-pressed={post.liked} aria-label={`${post.liked ? "Unlike" : "Like"} post, ${post.like_count} likes`}>
          <motion.span key={String(post.liked)} initial={{ scale: post.liked ? 0.6 : 1 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 12 }} className="inline-flex">
            <Heart size={18} className={post.liked ? "fill-rose-500" : ""} />
          </motion.span>
          <span className="tabular-nums" data-testid={`likes-${post.id}`}>{post.like_count}</span>
        </button>
        <button onClick={() => setShowComments((s) => !s)} className="btn btn-ghost !border-0" aria-expanded={showComments} aria-label={`Comments, ${post.comment_count}`}>
          <MessageCircle size={18} /> <span className="tabular-nums" data-testid={`comments-${post.id}`}>{post.comment_count}</span>
        </button>
      </footer>

      {showComments && <CommentList postId={post.id} postOwnerId={post.user.id} />}

      <ConfirmDialog open={confirmDelete} title="Delete this post?" message="This will permanently remove the post, its comments and likes." onConfirm={remove} onCancel={() => setConfirmDelete(false)} />
    </article>
  );
}
