import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { UPLOAD_DIR } from "./config";
import { HttpError } from "./errors";

const EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
};

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 20 * 1024 * 1024;

export function makeUpload(subdir: string, maxFiles: number) {
  const dir = path.join(UPLOAD_DIR, subdir);
  fs.mkdirSync(dir, { recursive: true });
  return multer({
    storage: multer.diskStorage({
      destination: dir,
      // The extension comes from the checked MIME type, never from the user's file name
      filename: (_req, file, cb) => cb(null, `${randomUUID()}${EXT[file.mimetype] ?? ""}`),
    }),
    limits: { fileSize: MAX_VIDEO_BYTES, files: maxFiles },
    fileFilter: (_req, file, cb) => (EXT[file.mimetype] ? cb(null, true) : cb(new HttpError(400, "Only JPG, PNG, GIF, WebP images and MP4, WebM or MOV videos are allowed."))),
  });
}

/** Reads the first bytes of a file to check that it really is an image or a video. */
function sniff(filePath: string): "image" | "video" | null {
  const fd = fs.openSync(filePath, "r");
  const buf = Buffer.alloc(16);
  fs.readSync(fd, buf, 0, 16, 0);
  fs.closeSync(fd);
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image"; // jpeg
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image"; // png
  if (buf.toString("ascii", 0, 4) === "GIF8") return "image";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image";
  if (buf.toString("ascii", 4, 8) === "ftyp") return "video"; // mp4 / mov
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return "video"; // webm
  return null;
}

export const publicUrl = (file: Express.Multer.File, subdir: string) => `/uploads/${subdir}/${file.filename}`;

export function removeUploadedFile(url: string | null | undefined) {
  if (!url || !url.startsWith("/uploads/")) return;
  const full = path.resolve(UPLOAD_DIR, url.slice("/uploads/".length));
  if (!full.startsWith(path.resolve(UPLOAD_DIR) + path.sep)) return; // never delete outside the uploads folder
  fs.rm(full, { force: true }, () => undefined);
}

const discard = (files: Express.Multer.File[]) => files.forEach((f) => fs.rm(f.path, { force: true }, () => undefined));

/** Checks type and size of uploaded files. Deletes them and throws if something is wrong. */
export function validateMedia(files: Express.Multer.File[], kind: "images" | "post"): ("image" | "video")[] {
  try {
    const kinds = files.map((f) => {
      const real = sniff(f.path);
      const claimed = f.mimetype.startsWith("video/") ? "video" : "image";
      if (!real || real !== claimed) throw new HttpError(400, "One of the files is not a valid image or video.");
      return real;
    });
    const videos = kinds.filter((k) => k === "video").length;
    if (kind === "images" && videos > 0) throw new HttpError(400, "Please upload an image.");
    if (videos > 0 && files.length > 1) throw new HttpError(400, "You can add up to 4 images or 1 video, not both.");
    files.forEach((f, i) => {
      if (kinds[i] === "image" && f.size > MAX_IMAGE_BYTES) throw new HttpError(400, "Each image must be 5 MB or smaller.");
      if (kinds[i] === "video" && f.size > MAX_VIDEO_BYTES) throw new HttpError(400, "A video must be 20 MB or smaller.");
    });
    return kinds;
  } catch (err) {
    discard(files);
    throw err;
  }
}
