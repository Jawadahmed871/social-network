import { Send, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useRealtime } from "../hooks/useRealtime";
import { api, errorMessage } from "../lib/api";
import { timeAgo } from "../lib/utils";
import type { Comment } from "../types";
import Avatar from "./Avatar";
import { Link } from "react-router-dom";

export default function CommentList({ postId, postOwnerId }: { postId: number; postOwnerId: number }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api.get<Comment[]>(`/posts/${postId}/comments`).then(setComments).catch((e) => showToast(errorMessage(e), "error")).finally(() => setLoading(false));
  }, [postId]); // eslint-disable-line react-hooks/exhaustive-deps

  // New and deleted comments arrive live
  useRealtime<{ postId: number; comment: Comment }>("comment:new", (e) => {
    if (e.postId === postId) setComments((prev) => (prev.some((c) => c.id === e.comment.id) ? prev : [...prev, e.comment]));
  });
  useRealtime<{ postId: number; commentId: number }>("comment:deleted", (e) => {
    if (e.postId === postId) setComments((prev) => prev.filter((c) => c.id !== e.commentId));
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const comment = await api.post<Comment>(`/posts/${postId}/comments`, { content: text.trim() });
      setComments((prev) => (prev.some((c) => c.id === comment.id) ? prev : [...prev, comment]));
      setText("");
    } catch (err) {
      showToast(errorMessage(err), "error");
    } finally {
      setSending(false);
    }
  };

  const remove = async (id: number) => {
    try {
      await api.del(`/comments/${id}`);
      setComments((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      showToast(errorMessage(err), "error");
    }
  };

  return (
    <div className="mt-3 border-t border-slate-200 pt-3 dark:border-white/10">
      {loading && <p className="text-sm text-slate-500">Loading comments...</p>}
      <ul className="space-y-3" aria-label="Comments">
        {comments.map((c) => (
          <li key={c.id} className="flex gap-2.5">
            <Avatar user={c.user} size={32} />
            <div className="min-w-0 flex-1 rounded-2xl bg-slate-100 px-3 py-2 dark:bg-white/5">
              <div className="flex items-center justify-between gap-2">
                <Link to={`/profile/${c.user.username}`} className="truncate text-sm font-semibold text-slate-900 hover:underline dark:text-white">{c.user.display_name}</Link>
                <span className="shrink-0 text-xs text-slate-500">{timeAgo(c.created_at)}</span>
              </div>
              <p className="break-words text-sm">{c.content}</p>
            </div>
            {(c.user.id === user?.id || postOwnerId === user?.id) && (
              <button onClick={() => remove(c.id)} className="icon-btn !h-8 !w-8 self-center hover:!text-rose-600" aria-label={`Delete comment by ${c.user.display_name}`}><Trash2 size={15} /></button>
            )}
          </li>
        ))}
      </ul>
      {!loading && comments.length === 0 && <p className="text-sm text-slate-500">No comments yet. Be the first to comment.</p>}

      <form onSubmit={submit} className="mt-3 flex gap-2">
        <label htmlFor={`comment-${postId}`} className="sr-only">Write a comment</label>
        <input id={`comment-${postId}`} value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder="Write a comment..." className="field" autoComplete="off" />
        <button type="submit" disabled={!text.trim() || sending} className="btn btn-primary !px-3" aria-label="Send comment"><Send size={16} /></button>
      </form>
    </div>
  );
}
