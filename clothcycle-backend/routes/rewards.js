import crypto from "crypto";
import express from "express";
import { BADGE_REWARDS } from "../config/constants.js";
import { db, withReadCommittedTransaction } from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const REWARD_PREFIX_MAP = new Map(
  BADGE_REWARDS.map((r) => [r.badge_key, r.prefix])
);

function randomChars(length) {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

function generateCouponCode(badgeKey) {
  const prefix = REWARD_PREFIX_MAP.get(badgeKey) || "RWD";
  return `VST-${prefix}-${randomChars(4)}-${randomChars(4)}`;
}

/*
  GET /api/rewards/mine
  Returns all demo rewards claimed by the authenticated user
*/
router.get("/mine", requireAuth, async (req, res) => {
  const userId = req.user.id;

  try {
    const [rows] = await db.query(
      `SELECT
         ur.id,
         ur.badge_key,
         b.name AS badge_name,
         ur.brand_name,
         ur.offer_title,
         ur.coupon_code,
         ur.is_demo,
         COALESCE(br.terms, 'Demo, not redeemable.') AS terms,
         ur.claimed_at
       FROM user_rewards ur
       JOIN badges b ON b.id = ur.badge_id
       LEFT JOIN badge_rewards br ON br.badge_key = ur.badge_key
       WHERE ur.user_id = ?
       ORDER BY ur.claimed_at DESC, ur.id DESC`,
      [userId]
    );

    const rewards = rows.map((row) => ({
      id: row.id,
      badgeKey: row.badge_key,
      badgeName: row.badge_name,
      brandName: row.brand_name,
      offerTitle: row.offer_title,
      couponCode: row.coupon_code,
      isDemo: Boolean(row.is_demo),
      terms: row.terms,
      claimedAt: row.claimed_at,
    }));

    return res.json({ success: true, rewards });
  } catch (err) {
    console.error("Fetch rewards error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

/*
  POST /api/rewards/claim
  Claims the single demo coupon reward for an earned badge.
  No points are deducted. Double claims are blocked both by transaction lock and UNIQUE index.
*/
router.post("/claim", requireAuth, async (req, res) => {
  const userId = req.user.id;
  const badgeKey =
    typeof req.body?.badgeKey === "string" ? req.body.badgeKey.trim().toLowerCase() : "";

  if (!badgeKey || badgeKey.length > 50) {
    return res.status(400).json({ error: "Valid badgeKey is required" });
  }

  try {
    return await withReadCommittedTransaction(async (conn, { commit, rollback }) => {
      // Serialize concurrent claim requests for the same user
      const [lockedUser] = await conn.query(
        "SELECT id FROM users WHERE id = ? FOR UPDATE",
        [userId]
      );
      if (!lockedUser.length) {
        await rollback();
        return res.status(404).json({ error: "User not found" });
      }

      const [badgeRows] = await conn.query(
        `SELECT
           b.id,
           b.badge_key,
           b.name AS badge_name,
           br.brand_name,
           br.offer_title,
           br.terms,
           br.is_demo
         FROM badges b
         JOIN badge_rewards br ON br.badge_key = b.badge_key
         WHERE b.badge_key = ?`,
        [badgeKey]
      );
      if (!badgeRows.length) {
        await rollback();
        return res.status(404).json({ error: "Reward not found for this badge" });
      }

      const badge = badgeRows[0];

      // Confirm server-side that this user actually earned the badge
      const [earnedRows] = await conn.query(
        "SELECT id FROM user_badges WHERE user_id = ? AND badge_id = ?",
        [userId, badge.id]
      );
      if (!earnedRows.length) {
        await rollback();
        return res.status(403).json({
          error: "Badge is locked. Earn this badge before claiming its reward.",
        });
      }

      // Prevent claiming the same badge reward twice
      const [existingRows] = await conn.query(
        "SELECT id FROM user_rewards WHERE user_id = ? AND badge_id = ?",
        [userId, badge.id]
      );
      if (existingRows.length) {
        await rollback();
        return res.status(409).json({
          error: "Reward already claimed for this badge.",
        });
      }

      let insertId = null;
      let couponCode = "";
      for (let attempt = 0; attempt < 5; attempt++) {
        couponCode = generateCouponCode(badge.badge_key);
        try {
          const [ins] = await conn.query(
            `INSERT INTO user_rewards
               (user_id, badge_id, badge_key, brand_name, offer_title, coupon_code, is_demo)
             VALUES (?, ?, ?, ?, ?, ?, TRUE)`,
            [
              userId,
              badge.id,
              badge.badge_key,
              badge.brand_name,
              badge.offer_title,
              couponCode,
            ]
          );
          insertId = ins.insertId;
          break;
        } catch (err) {
          if (err.code === "ER_DUP_ENTRY" && String(err.message).includes("uniq_user_badge_reward")) {
            await rollback();
            return res.status(409).json({
              error: "Reward already claimed for this badge.",
            });
          }
          if (err.code === "ER_DUP_ENTRY" && attempt < 4) {
            continue; // Retry rare random coupon code collision
          }
          throw err;
        }
      }

      if (!insertId) {
        await rollback();
        return res.status(503).json({ error: "Could not generate a unique reward code. Please retry." });
      }

      const [createdRows] = await conn.query(
        `SELECT id, badge_key, brand_name, offer_title, coupon_code, is_demo, claimed_at
         FROM user_rewards
         WHERE id = ?`,
        [insertId]
      );

      await commit();

      const created = createdRows[0];
      return res.status(201).json({
        success: true,
        reward: {
          id: created.id,
          badgeKey: created.badge_key,
          badgeName: badge.badge_name,
          brandName: created.brand_name,
          offerTitle: created.offer_title,
          couponCode: created.coupon_code,
          isDemo: Boolean(created.is_demo),
          terms: badge.terms || "Demo, not redeemable.",
          claimedAt: created.claimed_at,
        },
      });
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Reward already claimed for this badge." });
    }
    console.error("Claim reward error:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;
