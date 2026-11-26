import {
  awardXP,
  getUserXP,
  getXPLogs,
  recordDailyLogin,
  getAllBadges,
  getUserBadges,
  awardBadge,
  getAllCollectibles,
  getUserCollectibles,
  awardCollectible,
  createNotification,
  getUserNotifications,
  getLeaderboard,
  getAllLevels,
  trackActivity,
  getUserActivityItems,
} from "../models/gamificationModel.js";
import pool from "../config/db.js";

// XP is reported by the app after a story, quiz or museum visit. The server cannot see
// those actions, so it bounds what a single report and a single day can add.
const MAX_XP_PER_AWARD = 100;
const MAX_SELF_REPORTED_XP_PER_DAY = 1500;
const isPositiveId = (v) => /^\d+$/.test(String(v ?? "")) && Number(v) > 0;

export const getXP = async (req, res) => {
  try {
    const xp = await getUserXP(req.user.id);
    res.status(200).json({ success: true, data: xp });
  } catch (error) {
    console.error("Get XP error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const awardXPRoute = async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    if (!Number.isInteger(amount) || amount < 1 || amount > MAX_XP_PER_AWARD) {
      return res.status(400).json({ success: false, message: `XP amount must be a whole number from 1 to ${MAX_XP_PER_AWARD}` });
    }
    const reason = String(req.body.reason || "activity").slice(0, 200);
    const today = await pool.query(
      `SELECT COALESCE(SUM(amount), 0)::int AS total FROM xp_logs
       WHERE user_id = $1 AND created_at >= date_trunc('day', NOW())`,
      [req.user.id],
    );
    if ((today.rows[0]?.total || 0) + amount > MAX_SELF_REPORTED_XP_PER_DAY) {
      return res.status(429).json({ success: false, message: "Daily XP limit reached. Come back tomorrow." });
    }
    const result = await awardXP(req.user.id, amount, reason);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    console.error("Award XP error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getLevels = async (req, res) => {
  try {
    const levels = await getAllLevels();
    res.status(200).json({ success: true, data: levels });
  } catch (error) {
    console.error("Get levels error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getBadges = async (req, res) => {
  try {
    const badges = await getAllBadges();
    res.status(200).json({ success: true, data: badges });
  } catch (error) {
    console.error("Get badges error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getUserBadgesRoute = async (req, res) => {
  try {
    const badges = await getUserBadges(req.user.id);
    res.status(200).json({ success: true, data: badges });
  } catch (error) {
    console.error("Get user badges error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const awardBadgeRoute = async (req, res) => {
  try {
    const { badgeId } = req.body;
    if (!isPositiveId(badgeId)) return res.status(400).json({ success: false, message: "Invalid badge" });
    const exists = await pool.query(`SELECT 1 FROM badges WHERE id = $1`, [badgeId]);
    if (!exists.rows[0]) return res.status(404).json({ success: false, message: "Badge not found" });
    const badge = await awardBadge(req.user.id, badgeId);
    res.status(200).json({ success: true, data: badge });
  } catch (error) {
    console.error("Award badge error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getCollectibles = async (req, res) => {
  try {
    const collectibles = await getAllCollectibles();
    res.status(200).json({ success: true, data: collectibles });
  } catch (error) {
    console.error("Get collectibles error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getUserCollectiblesRoute = async (req, res) => {
  try {
    const collectibles = await getUserCollectibles(req.user.id);
    res.status(200).json({ success: true, data: collectibles });
  } catch (error) {
    console.error("Get user collectibles error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const awardCollectibleRoute = async (req, res) => {
  try {
    const { collectibleId } = req.body;
    if (!isPositiveId(collectibleId)) return res.status(400).json({ success: false, message: "Invalid collectible" });
    const collectible = await awardCollectible(req.user.id, collectibleId);
    res.status(200).json({ success: true, data: collectible });
  } catch (error) {
    console.error("Award collectible error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getLeaderboardRoute = async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 100);
    const leaderboard = await getLeaderboard(limit);
    res.status(200).json({ success: true, data: leaderboard });
  } catch (error) {
    console.error("Get leaderboard error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const dailyLogin = async (req, res) => {
  try {
    const result = await recordDailyLogin(req.user.id);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    console.error("Daily login error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getUserNotificationsRoute = async (req, res) => {
  try {
    const notifications = await getUserNotifications(req.user.id);
    res.status(200).json({ success: true, data: notifications });
  } catch (error) {
    console.error("Get notifications error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const trackActivityRoute = async (req, res) => {
  try {
    const { activityType, itemId, metadata } = req.body;
    if (typeof activityType !== "string" || !/^[a-z_]{1,40}$/i.test(activityType)) {
      return res.status(400).json({ success: false, message: "Invalid activity type" });
    }
    if (metadata !== undefined && JSON.stringify(metadata).length > 2000) {
      return res.status(400).json({ success: false, message: "Activity details are too large" });
    }
    const result = await trackActivity(
      req.user.id,
      activityType,
      itemId,
      metadata || {},
    );
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    console.error("Track activity error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getUserActivityItemsRoute = async (req, res) => {
  try {
    const { activityType } = req.params;
    const items = await getUserActivityItems(req.user.id, activityType);
    res.status(200).json({ success: true, data: items });
  } catch (error) {
    console.error("Get user activity items error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};
