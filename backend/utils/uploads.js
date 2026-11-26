import crypto from "crypto";
import fs from "fs";
import path from "path";

/**
 * Upload safety helpers.
 *
 * - The stored file name is random and its extension comes from the allow-list below,
 *   never from the name the browser sent (so "photo.html" cannot become an HTML page).
 * - After the upload, the first bytes are checked against the expected file signature;
 *   anything that does not match is deleted and rejected.
 */

// mimetype -> { ext, kind, check(buffer) }
const startsWith = (buf, bytes, offset = 0) => bytes.every((b, i) => buf[offset + i] === b);
const ascii = (buf, text, offset = 0) => buf.slice(offset, offset + text.length).toString("latin1") === text;

export const FILE_TYPES = {
  "image/jpeg": { ext: ".jpg", kind: "image", check: (b) => startsWith(b, [0xff, 0xd8, 0xff]) },
  "image/png": { ext: ".png", kind: "image", check: (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  "image/webp": { ext: ".webp", kind: "image", check: (b) => ascii(b, "RIFF") && ascii(b, "WEBP", 8) },
  "image/gif": { ext: ".gif", kind: "image", check: (b) => ascii(b, "GIF87a") || ascii(b, "GIF89a") },
  "audio/mpeg": { ext: ".mp3", kind: "audio", check: (b) => ascii(b, "ID3") || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) },
  "audio/mp3": { ext: ".mp3", kind: "audio", check: (b) => ascii(b, "ID3") || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) },
  "audio/wav": { ext: ".wav", kind: "audio", check: (b) => ascii(b, "RIFF") && ascii(b, "WAVE", 8) },
  "audio/x-wav": { ext: ".wav", kind: "audio", check: (b) => ascii(b, "RIFF") && ascii(b, "WAVE", 8) },
  "audio/wave": { ext: ".wav", kind: "audio", check: (b) => ascii(b, "RIFF") && ascii(b, "WAVE", 8) },
  "audio/ogg": { ext: ".ogg", kind: "audio", check: (b) => ascii(b, "OggS") },
  "audio/webm": { ext: ".webm", kind: "audio", check: (b) => startsWith(b, [0x1a, 0x45, 0xdf, 0xa3]) },
  "audio/mp4": { ext: ".m4a", kind: "audio", check: (b) => ascii(b, "ftyp", 4) },
  "audio/x-m4a": { ext: ".m4a", kind: "audio", check: (b) => ascii(b, "ftyp", 4) },
  "video/mp4": { ext: ".mp4", kind: "video", check: (b) => ascii(b, "ftyp", 4) },
  "video/quicktime": { ext: ".mov", kind: "video", check: (b) => ascii(b, "ftyp", 4) || ascii(b, "moov", 4) || ascii(b, "wide", 4) },
  "video/webm": { ext: ".webm", kind: "video", check: (b) => startsWith(b, [0x1a, 0x45, 0xdf, 0xa3]) },
  "audio/aac": { ext: ".aac", kind: "audio", check: (b) => b[0] === 0xff && (b[1] & 0xf6) === 0xf0 },
  "audio/flac": { ext: ".flac", kind: "audio", check: (b) => ascii(b, "fLaC") },
  "image/heic": { ext: ".heic", kind: "image", check: (b) => ascii(b, "ftyp", 4) },
  "image/heif": { ext: ".heif", kind: "image", check: (b) => ascii(b, "ftyp", 4) },
  "application/pdf": { ext: ".pdf", kind: "document", check: (b) => ascii(b, "%PDF-") },
};

/** "audio/webm;codecs=opus" -> "audio/webm" */
export const baseMime = (mimetype) => String(mimetype || "").split(";")[0].trim().toLowerCase();

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const CONTRIBUTION_TYPES = Object.keys(FILE_TYPES);

const uploadError = (message) => {
  const err = new Error(message);
  err.code = "UNSUPPORTED_FILE";
  return err;
};

/** multer fileFilter that only accepts the given mimetypes. */
export const mimeFilter = (allowed) => (req, file, cb) => {
  if (allowed.includes(baseMime(file.mimetype))) return cb(null, true);
  return cb(uploadError("This file type is not supported"));
};

/** multer filename callback: random name + extension from the allow-list. */
export const safeFilename = (prefix) => (req, file, cb) => {
  const type = FILE_TYPES[baseMime(file.mimetype)];
  if (!type) return cb(uploadError("This file type is not supported"));
  cb(null, `${prefix}-${Date.now()}-${crypto.randomBytes(8).toString("hex")}${type.ext}`);
};

/**
 * Express middleware placed after multer: checks the real file signature and deletes
 * the file if it does not match the declared type.
 */
export const verifyUploadedFile = (req, res, next) => {
  const file = req.file;
  if (!file) return next();
  const type = FILE_TYPES[baseMime(file.mimetype)];
  let ok = false;
  try {
    const fd = fs.openSync(file.path, "r");
    const head = Buffer.alloc(16);
    fs.readSync(fd, head, 0, 16, 0);
    fs.closeSync(fd);
    ok = Boolean(type && type.check(head));
  } catch {
    ok = false;
  }
  if (!ok) {
    fs.rm(file.path, { force: true }, () => {});
    return res.status(400).json({ error: "The file content does not match its type" });
  }
  return next();
};

/** Resolves a stored "/uploads/..." URL to a path, refusing anything outside uploadsRoot. */
export const resolveUploadPath = (uploadsRoot, fileUrl) => {
  const rel = String(fileUrl || "").replace(/^\/?uploads\//, "");
  const full = path.resolve(uploadsRoot, rel);
  const root = path.resolve(uploadsRoot) + path.sep;
  return full.startsWith(root) ? full : null;
};
