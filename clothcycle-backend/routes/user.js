import express from "express";
import { db } from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/*
  GET /api/user/me
  Returns authenticated user's profile, donation history, and all badges
*/
router.get("/me", requireAuth, async (req, res) => {
  const userId = req.user.id;

  try {
    const [users] = await db.query(
      "SELECT id, name, email, points, donations FROM users WHERE id = ?",
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    const [history] = await db.query(
      "SELECT id, user_id, bin_id, items, weight_kg, points_earned, created_at FROM donations WHERE user_id = ? ORDER BY created_at DESC, id DESC",
      [userId]
    );

    const totalKg = Number(
      history.reduce((sum, row) => sum + Number(row.weight_kg || 0), 0).toFixed(2)
    );
    const familiesHelped = history.reduce(
      (sum, row) => sum + Math.floor(Number(row.items || 0) / 2),
      0
    );

    const [badgeRows] = await db.query(
      `SELECT
         b.id,
         b.badge_key,
         b.name,
         b.description,
         b.icon,
         b.min_kg,
         ub.earned_at
       FROM badges b
       LEFT JOIN user_badges ub ON ub.badge_id = b.id AND ub.user_id = ?
       ORDER BY b.min_kg ASC`,
      [userId]
    );

    const badges = badgeRows.map((b) => ({
      id: b.id,
      key: b.badge_key,
      name: b.name,
      description: b.description,
      icon: b.icon,
      min_kg: Number(b.min_kg),
      earned: b.earned_at !== null,
      earned_at: b.earned_at,
    }));

    return res.json({
      success: true,
      profile: users[0],
      totalKg,
      familiesHelped,
      history,
      badges,
    });
  } catch (err) {
    console.error("User fetch error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

/*
  PUT /api/user/me
  Updates authenticated user's name and email
*/
router.put("/me", requireAuth, async (req, res) => {
  const userId = req.user.id;
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";

  if (!name || !email) {
    return res.status(400).json({ error: "Name and email are required" });
  }
  if (name.length > 100) {
    return res.status(400).json({ error: "Name must be 100 characters or fewer" });
  }
  if (!EMAIL_RE.test(email) || email.length > 120) {
    return res.status(400).json({ error: "Invalid email address" });
  }

  try {
    await db.query(
      "UPDATE users SET name = ?, email = ? WHERE id = ?",
      [name, email, userId]
    );

    const [updated] = await db.query(
      "SELECT id, name, email, points, donations FROM users WHERE id = ?",
      [userId]
    );

    return res.json({
      success: true,
      message: "User updated successfully",
      profile: updated[0],
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Email already registered" });
    }
    console.error("Update user error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

export default router;
