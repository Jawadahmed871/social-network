import { ImagePlus, X } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { useToast } from "../context/ToastContext";
import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from "../lib/utils";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

interface Props {
  files: File[];
  onChange: (files: File[]) => void;
}

export default function MediaUploader({ files, onChange }: Props) {
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const previews = useMemo(() => files.map((f) => ({ file: f, url: URL.createObjectURL(f), video: VIDEO_TYPES.includes(f.type) })), [files]);
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews]);

  const add = (incoming: File[]) => {
    const all = [...files, ...incoming];
    const error = (message: string) => showToast(message, "error");
    if (all.some((f) => !IMAGE_TYPES.includes(f.type) && !VIDEO_TYPES.includes(f.type))) return error("Only JPG, PNG, WebP, GIF images and MP4, WebM or MOV videos are allowed.");
    const videos = all.filter((f) => VIDEO_TYPES.includes(f.type));
    const images = all.filter((f) => IMAGE_TYPES.includes(f.type));
    if (videos.length > 0 && (images.length > 0 || videos.length > 1)) return error("You can add up to 4 images or 1 video, not both.");
    if (images.length > 4) return error("You can add up to 4 images.");
    if (images.some((f) => f.size > MAX_IMAGE_BYTES)) return error("Each image must be 5 MB or smaller.");
    if (videos.some((f) => f.size > MAX_VIDEO_BYTES)) return error("A video must be 20 MB or smaller.");
    onChange(all);
  };

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={[...IMAGE_TYPES, ...VIDEO_TYPES].join(",")}
        className="sr-only"
        aria-label="Add photos or a video"
        onChange={(e) => {
          add(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <button type="button" onClick={() => inputRef.current?.click()} className="btn btn-ghost !px-3" aria-label="Add photos or a video">
        <ImagePlus size={18} /> <span className="hidden sm:inline">Photo / Video</span>
      </button>

      {previews.length > 0 && (
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Selected files">
          {previews.map((p, i) => (
            <li key={p.url} className="relative overflow-hidden rounded-xl bg-slate-200 dark:bg-slate-800">
              {p.video ? <video src={p.url} className="h-28 w-full object-cover" muted /> : <img src={p.url} alt={`Preview of ${p.file.name}`} className="h-28 w-full object-cover" />}
              <button type="button" onClick={() => onChange(files.filter((_, idx) => idx !== i))} className="absolute right-1 top-1 rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80" aria-label={`Remove ${p.file.name}`}>
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
