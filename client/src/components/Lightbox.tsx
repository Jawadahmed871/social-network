import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect } from "react";
import type { Media } from "../types";

interface Props {
  images: Media[];
  index: number;
  onClose: () => void;
  onChange: (index: number) => void;
}

export default function Lightbox({ images, index, onClose, onChange }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onChange((index + 1) % images.length);
      if (e.key === "ArrowLeft") onChange((index - 1 + images.length) % images.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, images.length, onChange, onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Image viewer" className="fixed inset-0 z-[65] flex items-center justify-center bg-black/90 p-4" onClick={onClose}>
      <button className="icon-btn absolute right-4 top-4 !text-white hover:!bg-white/20" onClick={onClose} aria-label="Close image viewer"><X size={24} /></button>
      {images.length > 1 && (
        <>
          <button className="icon-btn absolute left-3 !text-white hover:!bg-white/20" onClick={(e) => { e.stopPropagation(); onChange((index - 1 + images.length) % images.length); }} aria-label="Previous image"><ChevronLeft size={28} /></button>
          <button className="icon-btn absolute right-3 !text-white hover:!bg-white/20" onClick={(e) => { e.stopPropagation(); onChange((index + 1) % images.length); }} aria-label="Next image"><ChevronRight size={28} /></button>
        </>
      )}
      <img src={images[index].url} alt={`Photo ${index + 1} of ${images.length}`} className="max-h-full max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
    </div>
  );
}
