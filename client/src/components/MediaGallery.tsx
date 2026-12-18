import { useState } from "react";
import type { Media } from "../types";
import Lightbox from "./Lightbox";

export default function MediaGallery({ media, author }: { media: Media[]; author: string }) {
  const [open, setOpen] = useState<number | null>(null);
  if (media.length === 0) return null;

  const video = media.find((m) => m.type === "video");
  if (video) {
    return <video src={video.url} controls preload="metadata" className="mt-3 max-h-[28rem] w-full rounded-xl bg-black" aria-label={`Video by ${author}`} />;
  }

  const grid = media.length === 1 ? "grid-cols-1" : "grid-cols-2";
  return (
    <>
      <div className={`mt-3 grid gap-1 overflow-hidden rounded-xl ${grid}`}>
        {media.map((m, i) => (
          <button key={m.id} onClick={() => setOpen(i)} className="group relative overflow-hidden bg-slate-200 dark:bg-slate-800" aria-label={`Open photo ${i + 1} of ${media.length}`}>
            <img src={m.url} alt={`Photo ${i + 1} shared by ${author}`} loading="lazy" className={`w-full object-cover transition group-hover:scale-[1.02] ${media.length === 1 ? "max-h-[28rem]" : "h-48"}`} />
          </button>
        ))}
      </div>
      {open !== null && <Lightbox images={media} index={open} onClose={() => setOpen(null)} onChange={setOpen} />}
    </>
  );
}
