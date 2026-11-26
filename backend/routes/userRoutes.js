import { Router } from "express";
import bcrypt from "bcryptjs";
import { authMiddleware } from "../middleware/authMiddleWare.js";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import {
  updateUserProfile,
  updateUserNotifications,
  updateUserAccessibility,
  updatePassword,
  deleteUserById,
  findUserById,
  revokeUserTokens,
} from "../models/userModels.js";
import { accountActionLimiter } from "../middleware/rateLimiter.js";
import { IMAGE_TYPES, mimeFilter, safeFilename, verifyUploadedFile } from "../utils/uploads.js";

// Fields that never leave the server in profile responses.
const toSafeUser = (user) => {
  const { password, otp, otp_expires, otp_attempts, otp_purpose, token_version, google_id, ...safe } = user || {};
  return safe;
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = Router();

// Avatar upload
const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, "../uploads/avatars");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  // Random name with an allow-listed extension (never the browser's file name).
  filename: (req, file, cb) => safeFilename(`avatar-${req.user.id}`)(req, file, cb),
});
const uploadAvatar = multer({
  storage: avatarStorage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  // JPEG, PNG, WebP and GIF only; SVG is refused because it can carry scripts.
  fileFilter: mimeFilter(IMAGE_TYPES),
});

// ─── PUT /api/users/explorer-type ────────────────────────────────────────────
router.put("/explorer-type", authMiddleware, async (req, res) => {
  try {
    const { explorerType } = req.body;
    const valid = ['warrior', 'nature-lover', 'royal-historian', 'folktale-hunter', 'music-explorer'];
    if (!valid.includes(explorerType))
      return res.status(400).json({ error: "Invalid explorer type" });

    await updateUserProfile(req.user.id, { explorer_type: explorerType });
    res.json({ message: "Explorer type saved", explorerType });
  } catch (err) {
    res.status(500).json({ error: "Failed to save explorer type" });
  }
});

// ─── GET /api/users/profile ──────────────────────────────────────────────────
router.get("/profile", authMiddleware, async (req, res) => {
  res.json({ user: toSafeUser(req.user) });
});

// ─── PUT /api/users/profile ──────────────────────────────────────────────────
router.put("/profile", authMiddleware, async (req, res) => {
  try {
    const { fullName, bio, interests, language } = req.body;
    const updates = {};

    if (fullName !== undefined) {
      const name = String(fullName).trim();
      if (name.length < 2 || name.length > 120) return res.status(400).json({ error: "Name must be 2 to 120 characters" });
      updates.name = name;
    }
    if (bio !== undefined) updates.bio = String(bio).trim().slice(0, 1000);
    if (interests !== undefined) {
      if (!Array.isArray(interests)) return res.status(400).json({ error: "Interests must be a list" });
      updates.interests = interests.slice(0, 30).map((i) => String(i).slice(0, 60));
    }
    if (language !== undefined) {
      const supported = ["English (UK)", "Kinyarwanda", "French"];
      if (!supported.includes(language)) return res.status(400).json({ error: "Unsupported language" });
      updates.language = language;
    }

    const updated = await updateUserProfile(req.user.id, updates);
    if (!updated) return res.status(400).json({ error: "No fields to update" });

    res.json({ user: toSafeUser(updated), message: "Profile updated successfully" });
  } catch (err) {
    console.error("Profile update error:", err);
    res.status(500).json({ error: "Profile update failed" });
  }
});

// ─── POST /api/users/avatar ──────────────────────────────────────────────────
router.post(
  "/avatar",
  authMiddleware,
  accountActionLimiter,
  uploadAvatar.single("avatar"),
  verifyUploadedFile,
  async (req, res) => {
    try {
      if (!req.file)
        return res.status(400).json({ error: "No image uploaded" });
      const avatarUrl = `/uploads/avatars/${req.file.filename}`;
      await updateUserProfile(req.user.id, { avatar: avatarUrl });
      res.json({ avatar: avatarUrl, message: "Avatar updated" });
    } catch (err) {
      res.status(500).json({ error: "Avatar upload failed" });
    }
  },
);

// ─── PUT /api/users/notifications ────────────────────────────────────────────
router.put("/notifications", authMiddleware, async (req, res) => {
  try {
    const { archiveUpdates, newsletter, eventReminders } = req.body;
    const notifications = {
      archiveUpdates: Boolean(archiveUpdates),
      newsletter: Boolean(newsletter),
      eventReminders: Boolean(eventReminders),
    };
    await updateUserNotifications(req.user.id, notifications);
    res.json({ message: "Notification preferences saved" });
  } catch (err) {
    res.status(500).json({ error: "Failed to update notifications" });
  }
});

// ─── PUT /api/users/accessibility ────────────────────────────────────────────
router.put("/accessibility", authMiddleware, async (req, res) => {
  try {
    const {
      fontSize,
      highContrast,
      reduceMotion,
      voice,
      dateFormat,
      timezone,
    } = req.body;
    const short = (v) => (v === undefined || v === null ? v : String(v).slice(0, 60));
    const accessibility = {
      fontSize: short(fontSize),
      highContrast: Boolean(highContrast),
      reduceMotion: Boolean(reduceMotion),
      voice: short(voice),
      dateFormat: short(dateFormat),
      timezone: short(timezone),
    };
    await updateUserAccessibility(req.user.id, accessibility);
    res.json({ message: "Accessibility profile saved" });
  } catch (err) {
    res.status(500).json({ error: "Failed to save accessibility profile" });
  }
});

router.put("/password", authMiddleware, accountActionLimiter, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: "Current and new password are required" });
    }
    if (typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 128) {
      return res.status(400).json({ error: "Password must be 8 to 128 characters" });
    }
    if (!req.user.password) {
      return res.status(400).json({ error: "This account signs in with Google. Use \"Forgot password\" to add a password." });
    }

    const isValid = await bcrypt.compare(String(currentPassword), req.user.password);
    if (!isValid) return res.status(401).json({ error: "Current password is incorrect" });

    // updatePassword also raises token_version: every other session is signed out.
    const hashedPassword = await bcrypt.hash(newPassword, 12);
    await updatePassword(req.user.email, hashedPassword);
    const { signToken } = await import("../utils/authTokens.js");
    const refreshed = await findUserById(req.user.id);
    // A fresh token keeps this device signed in.
    res.json({ message: "Password updated successfully", token: signToken(refreshed) });
  } catch (err) {
    res.status(500).json({ error: "Password update failed" });
  }
});

// ─── PUT /api/users/language ─────────────────────────────────────────────────
router.put("/language", authMiddleware, async (req, res) => {
  try {
    const { language } = req.body;
    const supported = ["English (UK)", "Kinyarwanda", "French"];
    if (!supported.includes(language))
      return res.status(400).json({ error: "Unsupported language" });

    await updateUserProfile(req.user.id, { language });
    res.json({ message: "Language updated", language });
  } catch (err) {
    res.status(500).json({ error: "Language update failed" });
  }
});

// ─── DELETE /api/users/account ───────────────────────────────────────────────
router.delete("/account", authMiddleware, accountActionLimiter, async (req, res) => {
  try {
    const { password } = req.body;
    if (!password)
      return res
        .status(400)
        .json({ error: "Password is required to delete account" });
    if (!req.user.password) {
      return res.status(400).json({ error: "This account signs in with Google. Use \"Forgot password\" to add a password first." });
    }

    const isValid = await bcrypt.compare(String(password), req.user.password);
    if (!isValid) return res.status(401).json({ error: "Incorrect password" });

    // Remove user from PostgreSQL
    await deleteUserById(req.user.id);

    res.json({ message: "Account deleted successfully" });
  } catch (err) {
    console.error("Account deletion error:", err);
    res.status(500).json({ error: "Account deletion failed" });
  }
});

// ─── POST /api/users/deactivate ──────────────────────────────────────────────
router.post("/deactivate", authMiddleware, async (req, res) => {
  try {
    await updateUserProfile(req.user.id, { status: "deactivated" });
    await revokeUserTokens(req.user.id);
    res.json({
      message: "Account deactivated. You can reactivate by contacting support.",
    });
  } catch (err) {
    res.status(500).json({ error: "Deactivation failed" });
  }
});

// ─── GET /api/users/sessions ─────────────────────────────────────────────────
router.get("/sessions", authMiddleware, async (req, res) => {
  try {
    // Sessions are currently handled via JWT tokens only
    res.json({ sessions: [] });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch sessions" });
  }
});

// ─── DELETE /api/users/sessions/:id ──────────────────────────────────────────
router.delete("/sessions/:id", authMiddleware, async (req, res) => {
  try {
    // Tokens are not tracked one by one, so ending a session signs out every device.
    await revokeUserTokens(req.user.id);
    res.json({ message: "Signed out on all devices" });
  } catch (err) {
    res.status(500).json({ error: "Failed to terminate session" });
  }
});

// ─── GET /api/users/export-data ──────────────────────────────────────────────
router.get("/export-data", authMiddleware, async (req, res) => {
  try {
    res.json({
      exportedAt: new Date().toISOString(),
      user: toSafeUser(req.user),
      saved: [],
      history: [],
      contributions: [],
    });
  } catch (err) {
    res.status(500).json({ error: "Export failed" });
  }
});

export default router;
