import { Router } from "express";
import { authMiddleware } from "../middleware/authMiddleWare.js";
import {
  getOverview, listMinerals, getMineral, listRocks, getRock, listLocations, listRegions,
  listArticles, getArticle, search,
  adminStats, adminList, adminGet, adminCreate, adminUpdate, adminArchive, adminAudit,
} from "../controller/miningController.js";

const router = Router();

// Roles allowed to manage mining content. Platform admins plus the
// mining-specific editor roles from the scope document.
export const MINING_EDITOR_ROLES = ["admin", "mining_admin", "mining_editor"];
const miningEditorOnly = (req, res, next) => {
  if (!req.user) return res.status(401).json({ success: false, message: "Not authorized" });
  if (!MINING_EDITOR_ROLES.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: "Mining editor access only" });
  }
  next();
};

// Public, read-only
router.get("/overview", getOverview);
router.get("/minerals", listMinerals);
router.get("/minerals/:slug", getMineral);
router.get("/rocks", listRocks);
router.get("/rocks/:slug", getRock);
router.get("/locations", listLocations);
router.get("/regions", listRegions);
router.get("/articles", listArticles);
router.get("/articles/:slug", getArticle);
router.get("/search", search);

// Administration
router.use("/admin", authMiddleware, miningEditorOnly);
router.get("/admin/stats", adminStats);
router.get("/admin/audit", adminAudit);
router.get("/admin/:entity", adminList);
router.get("/admin/:entity/:id", adminGet);
router.post("/admin/:entity", adminCreate);
router.put("/admin/:entity/:id", adminUpdate);
router.delete("/admin/:entity/:id", adminArchive);

export default router;
