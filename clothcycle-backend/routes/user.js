import bcrypt from "bcryptjs";
import express from "express";
import jwt from "jsonwebtoken";
import { getAuthRateLimits } from "../config/constants.js";
import { db } from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";
import { createIpRateLimiter } from "../middleware/rateLimit.js";

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const authLimits = getAuthRateLimits();
const passwordChangeLimiter = createIpRateLimiter({
  windowMs: authLimits.windowMinutes * 60_000,
  maxRequests: authLimits.passwordChangeIpMax,
  message: "Too many password change attempts. Please try again later.",
});

/*
  GET /api/user/me
  Returns authenticated user's profile, donation history, and all badges
*/
router.get("/me", requireAuth, async (req, res) => {
  const userId = req.user.id;

  try {
    const [users] = await db.query(
      "SELECT id, name, email, points, donations, created_at FROM users WHERE id = ?",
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
         ub.earned_at,
         br.brand_name AS reward_brand_name,
         br.offer_title AS reward_offer_title,
         br.description AS reward_description,
         br.terms AS reward_terms,
         br.is_demo AS reward_is_demo,
         ur.coupon_code AS reward_coupon_code,
         ur.claimed_at AS reward_claimed_at
       FROM badges b
       LEFT JOIN user_badges ub ON ub.badge_id = b.id AND ub.user_id = ?
       LEFT JOIN badge_rewards br ON br.badge_key = b.badge_key
       LEFT JOIN user_rewards ur ON ur.badge_id = b.id AND ur.user_id = ?
       ORDER BY b.min_kg ASC`,
      [userId, userId]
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
      rewardClaimed: b.reward_coupon_code !== null,
      rewardCode: b.reward_coupon_code ?? null,
      reward: b.reward_brand_name
        ? {
            brandName: b.reward_brand_name,
            offerTitle: b.reward_offer_title,
            description: b.reward_description || "",
            terms: b.reward_terms || "Demo, not redeemable.",
            isDemo: Boolean(b.reward_is_demo),
            claimedAt: b.reward_claimed_at ?? null,
          }
        : null,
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
  Updates authenticated user's name and email.
  Changing the email address requires verifying currentPassword and returns a fresh JWT.
*/
router.put("/me", requireAuth, async (req, res) => {
  const userId = req.user.id;
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const currentPassword =
    typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "";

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
    const [existingRows] = await db.query(
      "SELECT id, email, password_hash, token_version FROM users WHERE id = ?",
      [userId]
    );
    if (!existingRows.length) {
      return res.status(404).json({ error: "User not found" });
    }

    const currentUser = existingRows[0];
    const emailChanged = email !== String(currentUser.email).toLowerCase();

    if (emailChanged) {
      if (!currentPassword) {
        return res.status(400).json({
          error: "Current password is required to change your email address.",
        });
      }
      if (currentPassword.length > 128) {
        return res.status(400).json({ error: "Current password is incorrect" });
      }
      const match = await bcrypt.compare(currentPassword, currentUser.password_hash);
      if (!match) {
        // Return 400 (not 401) so wrong current password does not trigger client logout.
        return res.status(400).json({ error: "Current password is incorrect" });
      }
    }

    await db.query(
      "UPDATE users SET name = ?, email = ? WHERE id = ?",
      [name, email, userId]
    );

    const [updated] = await db.query(
      "SELECT id, name, email, points, donations, created_at FROM users WHERE id = ?",
      [userId]
    );

    const response = {
      success: true,
      message: "User updated successfully",
      profile: updated[0],
    };

    if (emailChanged) {
      response.token = jwt.sign(
        { id: userId, email, tv: Number(currentUser.token_version ?? 0) },
        process.env.JWT_SECRET,
        { expiresIn: "7d", algorithm: "HS256" }
      );
    }

    return res.json(response);
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Email already registered" });
    }
    console.error("Update user error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

/*
  PUT /api/user/me/password
  Changes the authenticated user's password, revokes other sessions via token_version,
  and issues a fresh JWT so the current device stays signed in.
*/
router.put("/me/password", requireAuth, passwordChangeLimiter, async (req, res) => {
  const userId = req.user.id;
  const currentPassword =
    typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "";
  const newPassword =
    typeof req.body?.newPassword === "string" ? req.body.newPassword : "";

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: "Current and new passwords are required" });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: "New password must be at least 6 characters" });
  }
  if (newPassword.length > 128) {
    return res.status(400).json({ error: "New password must be 128 characters or fewer" });
  }
  if (newPassword === currentPassword) {
    return res.status(400).json({ error: "New password must be different from your current password" });
  }

  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    const [rows] = await conn.query(
      "SELECT id, email, password_hash, token_version FROM users WHERE id = ? FOR UPDATE",
      [userId]
    );
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ error: "User not found" });
    }

    const user = rows[0];
    const match = await bcrypt.compare(currentPassword, user.password_hash);
    if (!match) {
      await conn.rollback();
      // Return 400 (not 401) so wrong current password does not trigger client logout.
      return res.status(400).json({ error: "Current password is incorrect" });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    const nextVersion = Number(user.token_version ?? 0) + 1;

    await conn.query(
      "UPDATE users SET password_hash = ?, token_version = ? WHERE id = ?",
      [newHash, nextVersion, userId]
    );
    await conn.query(
      "UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE user_id = ? AND used_at IS NULL",
      [userId]
    );

    await conn.commit();

    const token = jwt.sign(
      { id: user.id, email: user.email, tv: nextVersion },
      process.env.JWT_SECRET,
      { expiresIn: "7d", algorithm: "HS256" }
    );

    return res.json({
      success: true,
      message: "Password updated. Other sessions have been signed out.",
      token,
    });
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch {
        // ignore rollback error
      }
    }
    console.error("Change password error:", err.message);
    return res.status(500).json({ error: "Server error" });
  } finally {
    if (conn) conn.release();
  }
});

export default router;
