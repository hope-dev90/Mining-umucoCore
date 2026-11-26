import express from "express";
import helmet from "helmet";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import authRouter from "./routes/authRoutes.js";
import userRouter from "./routes/userRoutes.js";
import heritageRouter from "./routes/heritageRoutes.js";
import savedRouter from "./routes/savedRoutes.js";
import historyRouter from "./routes/historyRoutes.js";
import contributionsRouter from "./routes/contributionsRoutes.js";
import calendarRouter from "./routes/calendarRoutes.js";
import collectionsRouter from "./routes/collectionsRoutes.js";
import kwibukaRouter from "./routes/kwibukaRoutes.js";
import audioRouter from "./routes/audioRoutes.js";
import videoRouter from "./routes/videoRoutes.js";
import gamificationRouter from "./routes/gamificationRoutes.js";
import searchRouter from "./routes/searchRoutes.js";
import proverbRouter from "./routes/proverbRoutes.js";
import exerciseRouter from "./routes/exerciseRoutes.js";
import locationsRouter from "./routes/locationsRoutes.js";
import adminRouter from "./routes/adminRoutes.js";
import newsRouter from "./routes/newsRoutes.js";
import aiRouter from "./routes/aiRoutes.js";
import miningRouter from "./routes/miningRoutes.js";
import { globalLimiter } from "./middleware/rateLimiter.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Trust the first proxy — required on Render where X-Forwarded-For is set
app.set('trust proxy', 1);

const isProduction = process.env.NODE_ENV === 'production';

// Browser origins allowed to call the API. Local development origins are only
// accepted outside production. Extra origins can be added with CORS_EXTRA_ORIGINS.
const PRODUCTION_ORIGINS = [
  'https://www.umucocore.rw',
  'https://umucocore.rw',
  'https://mining.umucocore.rw',
  'https://umucocore.vercel.app',
  'https://umuco-core.vercel.app',
];
const DEV_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:3000',
];
const EXTRA_ORIGINS = String(process.env.CORS_EXTRA_ORIGINS || '')
  .split(',').map((o) => o.trim()).filter(Boolean);
const ALLOWED_ORIGINS = new Set([
  ...PRODUCTION_ORIGINS,
  ...EXTRA_ORIGINS,
  ...(isProduction ? [] : DEV_ORIGINS),
]);
// Vercel preview deployments of this project (opt-in in production).
const allowVercelPreviews = !isProduction || process.env.ALLOW_VERCEL_PREVIEWS === 'true';
const VERCEL_PREVIEW_RE = /^https:\/\/umuco-core(-[a-z0-9-]+)?\.vercel\.app$/;

export const isAllowedOrigin = (origin) =>
  ALLOWED_ORIGINS.has(origin) || (allowVercelPreviews && VERCEL_PREVIEW_RE.test(origin));

app.use(
  helmet({
    // The API only returns JSON and uploaded media, so nothing may run here.
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        imgSrc: ["'self'"],
        mediaSrc: ["'self'"],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
      },
    },
    // Uploaded images and audio are shown on the frontend domains.
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    strictTransportSecurity: isProduction
      ? { maxAge: 15552000, includeSubDomains: true }
      : false,
  }),
);

app.use((req, res, next) => {
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  next();
});

app.use(
  cors({
    origin: (origin, callback) => {
      // Requests without an Origin header (mobile app, curl, health checks) carry no
      // browser credentials, so CORS does not apply to them.
      if (!origin) return callback(null, true);
      if (isAllowedOrigin(origin)) return callback(null, true);
      return callback(null, false);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    // Authentication uses the Authorization header, not cookies.
    credentials: false,
    maxAge: 600,
  }),
);

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: false, limit: "2mb" }));

// General abuse protection for the whole API (sensitive routes have tighter limits).
app.use(["/api", "/auth"], globalLimiter);

// Uploaded files are served as inert downloads: no sniffing, no scripts, and
// anything that is not an image, audio or video file is forced to download.
const INLINE_UPLOAD_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".mp3", ".m4a", ".wav", ".ogg", ".aac", ".flac", ".webm", ".mp4", ".mov"]);
app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"), {
    dotfiles: "deny",
    index: false,
    setHeaders: (res, filePath) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "default-src 'none'; img-src 'self'; media-src 'self'; sandbox");
      if (!INLINE_UPLOAD_EXT.has(path.extname(filePath).toLowerCase())) {
        res.setHeader("Content-Disposition", "attachment");
      }
    },
  }),
);

// Auth routes
app.use("/auth", authRouter);

// User routes
app.use("/api/users", userRouter);

// Content API routes
app.use("/api/heritage", heritageRouter);
app.use("/api/saved", savedRouter);
app.use("/api/history", historyRouter);
app.use("/api/contributions", contributionsRouter);
app.use("/api/calendar", calendarRouter);
app.use("/api/collections", collectionsRouter);
app.use("/api/kwibuka", kwibukaRouter);
app.use("/api/audio", audioRouter);
app.use("/api/video", videoRouter);
app.use("/api/proverbs", proverbRouter);
app.use("/api/exercises", exerciseRouter);
app.use("/api/locations", locationsRouter);
app.use("/api/news", newsRouter);
app.use("/api/gamification", gamificationRouter);
app.use("/api/search", searchRouter);
app.use("/api/admin", adminRouter);
app.use("/api/ai", aiRouter);
app.use("/api/mining", miningRouter); // Mining.UmucoCore platform
app.use("/api", searchRouter); // For /api/dashboard

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "Umuco Core API",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  });
});

// All other routes → 404 JSON (frontend is on Vercel, not served here)
app.use("*", (req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

// Errors never return stack traces, SQL or file paths to the client.
app.use((err, req, res, next) => {
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ error: "File too large" });
  }
  if (err.code === "UNSUPPORTED_FILE" || err.name === "MulterError") {
    return res.status(400).json({ error: err.message || "Invalid upload" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Request body too large" });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Malformed JSON" });
  }
  console.error(`[${req.method} ${req.originalUrl.split("?")[0]}]`, err.message);
  res.status(500).json({ success: false, message: "Internal server error" });
});

export default app;
