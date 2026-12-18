import { Globe, Lock, Send, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, errorMessage } from "../lib/api";
import type { Post, Visibility } from "../types";
import Avatar from "./Avatar";
import MediaUploader from "./MediaUploader";

const MAX = 500;
export const visibilityLabel: Record<Visibility, string> = { public: "Public", friends: "Friends only", me: "Only me" };
export const visibilityIcon = { public: Globe, friends: Users, me: Lock };

export default function PostComposer({ onPosted }: { onPosted: (post: Post) => void }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [content, setContent] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [visibility, setVisibility] = useState<Visibility>(user?.settings.default_post_visibility ?? "public");
  const [posting, setPosting] = useState(false);

  if (!user) return null;
  const empty = content.trim().length === 0 && files.length === 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (empty || posting) return;
    setPosting(true);
    try {
      const form = new FormData();
      form.append("content", content.trim());
      form.append("visibility", visibility);
      files.forEach((f) => form.append("media", f));
      const post = await api.post<Post>("/posts", form);
      onPosted(post);
      setContent("");
      setFiles([]);
      showToast("Post published");
    } catch (err) {
      showToast(errorMessage(err), "error");
    } finally {
      setPosting(false);
    }
  };

  return (
    <form onSubmit={submit} className="card p-4" aria-label="Create a post">
      <div className="flex gap-3">
        <Avatar user={user} />
        <div className="flex-1">
          <label htmlFor="composer" className="sr-only">What is on your mind?</label>
          <textarea
            id="composer"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={MAX}
            rows={3}
            placeholder={`What is on your mind, ${user.display_name.split(" ")[0]}?`}
            className="field min-h-[84px] resize-none py-3"
          />
          <MediaUploader files={files} onChange={setFiles} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 dark:border-white/10">
        <div className="flex items-center gap-3">
          <label htmlFor="post-visibility" className="sr-only">Who can see this post</label>
          <select id="post-visibility" value={visibility} onChange={(e) => setVisibility(e.target.value as Visibility)} className="field !min-h-[40px] !w-auto !py-0">
            {(Object.keys(visibilityLabel) as Visibility[]).map((v) => <option key={v} value={v}>{visibilityLabel[v]}</option>)}
          </select>
          <span className={`text-xs tabular-nums ${content.length > MAX - 50 ? "text-amber-600" : "text-slate-500"}`} aria-live="polite">{content.length}/{MAX}</span>
        </div>
        <button type="submit" disabled={empty || posting} className="btn btn-primary">
          <Send size={16} /> {posting ? "Posting..." : "Post"}
        </button>
      </div>
    </form>
  );
}
