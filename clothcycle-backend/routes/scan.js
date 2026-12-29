import express from "express";
import { db, withReadCommittedTransaction } from "../config/db.js";
import { getScanLimits } from "../config/constants.js";
import { requireAuth } from "../middleware/auth.js";
import { getKolkataDayStartEpochSeconds } from "../utils/dates.js";

const router = express.Router();

function parseStrictNumber(raw) {
  if (typeof raw === "number") return raw;
  if (typeof raw === "string" && raw.trim() !== "") return Number(raw.trim());
  return NaN;
}

// Write blocked scan logs outside any rolled-back transaction so they persist.
async function logScanAttempt({ userId, binId = null, qrCode = null, success, reason = null }) {
  try {
    await db.query(
      "INSERT INTO scans (user_id, bin_id, qr_code, success, reason) VALUES (?, ?, ?, ?, ?)",
      [userId, binId, qrCode ? String(qrCode).slice(0, 255) : null, success ? 1 : 0, reason]
    );
  } catch (err) {
    console.error("Failed to record scan log:", err);
  }
}

router.post("/", requireAuth, async (req, res) => {
  const userId = req.user.id;
  const rawBinCode = req.body?.binCode;
  const binCode = typeof rawBinCode === "string" ? rawBinCode.trim() : "";

  const limits = getScanLimits();

  // 1. Validate binCode
  if (!binCode || binCode.length > 50) {
    await logScanAttempt({
      userId,
      binId: null,
      qrCode: typeof rawBinCode === "string" ? rawBinCode : null,
      success: false,
      reason: "invalid_bin_code",
    });
    return res.status(400).json({ error: "Valid binCode is required" });
  }

  // 2. Find bin (so invalid-input logs can reference bin_id when valid)
  let bin;
  try {
    const [binRows] = await db.query(
      "SELECT id, bin_code, name FROM bins WHERE bin_code = ?",
      [binCode]
    );
    if (!binRows.length) {
      await logScanAttempt({
        userId,
        binId: null,
        qrCode: binCode,
        success: false,
        reason: "invalid_bin",
      });
      return res.status(404).json({ error: "Invalid bin code" });
    }
    bin = binRows[0];
  } catch (err) {
    console.error("Bin lookup error:", err);
    return res.status(500).json({ error: "Server error" });
  }

  // 3. Validate items & kg (reject booleans, arrays, objects)
  const items = parseStrictNumber(req.body?.items);
  const kg = parseStrictNumber(req.body?.kg);

  if (
    !Number.isInteger(items) ||
    items < limits.minItems ||
    items > limits.maxItems
  ) {
    await logScanAttempt({
      userId,
      binId: bin.id,
      qrCode: binCode,
      success: false,
      reason: "invalid_items",
    });
    return res.status(400).json({
      error: `items must be an integer between ${limits.minItems} and ${limits.maxItems}`,
    });
  }

  const hasValidDecimals = Math.abs(Math.round(kg * 100) - kg * 100) < 1e-6;
  if (
    !Number.isFinite(kg) ||
    kg < limits.minKg ||
    kg > limits.maxKg ||
    !hasValidDecimals
  ) {
    await logScanAttempt({
      userId,
      binId: bin.id,
      qrCode: binCode,
      success: false,
      reason: "invalid_weight",
    });
    return res.status(400).json({
      error: `kg must be a number between ${limits.minKg} and ${limits.maxKg} (up to 2 decimal places)`,
    });
  }

  const normalizedKg = Number(kg.toFixed(2));
  const cooldownSeconds = Math.round(limits.cooldownMinutes * 60);

  let outcome;
  try {
    outcome = await withReadCommittedTransaction(async (conn, { commit, rollback }) => {
      // 4. Lock the user row FIRST so parallel requests serialize per user.
      const [userRows] = await conn.query(
        "SELECT id, points, donations FROM users WHERE id = ? FOR UPDATE",
        [userId]
      );
      if (!userRows.length) {
        await rollback();
        return { kind: "not_found" };
      }

      // 5. Enforce per-(user, bin) cooldown using timezone-independent epoch comparison
      if (cooldownSeconds > 0) {
        const nowEpoch = Math.floor(Date.now() / 1000);
        const [lastAtBin] = await conn.query(
          `SELECT (? - UNIX_TIMESTAMP(created_at)) AS elapsed_sec
           FROM donations
           WHERE user_id = ? AND bin_id = ?
           ORDER BY created_at DESC, id DESC
           LIMIT 1`,
          [nowEpoch, userId, bin.id]
        );

        if (lastAtBin.length > 0 && lastAtBin[0].elapsed_sec < cooldownSeconds) {
          const retryAfterSeconds = Math.max(1, cooldownSeconds - lastAtBin[0].elapsed_sec);
          const retryMinutes = Math.ceil(retryAfterSeconds / 60);
          await rollback();
          return { kind: "cooldown", retryAfterSeconds, retryMinutes };
        }
      }

      // 6. Enforce per-user daily donation limit across all bins (Asia/Kolkata day boundary)
      const dayStartEpoch = getKolkataDayStartEpochSeconds();
      const [[dailyRow]] = await conn.query(
        `SELECT COUNT(*) AS count_today
         FROM donations
         WHERE user_id = ? AND UNIX_TIMESTAMP(created_at) >= ?`,
        [userId, dayStartEpoch]
      );

      if (Number(dailyRow.count_today) >= limits.dailyLimit) {
        await rollback();
        return { kind: "daily_limit" };
      }

      // 7. Insert donation
      const pointsEarned = items * 10;
      const familiesAdded = Math.floor(items / 2);
      const co2Added = Number((normalizedKg * 20).toFixed(2));

      await conn.query(
        "INSERT INTO donations (user_id, bin_id, items, weight_kg, points_earned) VALUES (?, ?, ?, ?, ?)",
        [userId, bin.id, items, normalizedKg, pointsEarned]
      );

      // 8. Update user's total points & donation item count
      await conn.query(
        "UPDATE users SET points = points + ?, donations = donations + ? WHERE id = ?",
        [pointsEarned, items, userId]
      );

      // 9. Update global impact row (safe even if primary key is not 1)
      await conn.query(
        "UPDATE impact SET total_kg = total_kg + ?, families_helped = families_helped + ?, co2_saved_kg = co2_saved_kg + ? ORDER BY id ASC LIMIT 1",
        [normalizedKg, familiesAdded, co2Added]
      );

      // 10. Compute total donated weight & award newly unlocked weight-based badges
      const [[weightRow]] = await conn.query(
        "SELECT COALESCE(SUM(weight_kg), 0) AS total_kg FROM donations WHERE user_id = ?",
        [userId]
      );
      const totalKg = Number(weightRow.total_kg);

      const [eligibleBadges] = await conn.query(
        `SELECT b.id, b.badge_key, b.name, b.description, b.icon, b.min_kg
         FROM badges b
         LEFT JOIN user_badges ub ON ub.badge_id = b.id AND ub.user_id = ?
         WHERE ub.id IS NULL AND ? >= b.min_kg
         ORDER BY b.min_kg ASC`,
        [userId, totalKg]
      );

      const newBadges = [];
      for (const badge of eligibleBadges) {
        const [insertRes] = await conn.query(
          "INSERT IGNORE INTO user_badges (user_id, badge_id) VALUES (?, ?)",
          [userId, badge.id]
        );
        if (insertRes.affectedRows > 0) {
          newBadges.push({
            key: badge.badge_key,
            name: badge.name,
            description: badge.description,
            icon: badge.icon,
            min_kg: Number(badge.min_kg),
          });
        }
      }

      // 11. Log successful scan inside the transaction
      await conn.query(
        "INSERT INTO scans (user_id, bin_id, qr_code, success, reason) VALUES (?, ?, ?, 1, 'ok')",
        [userId, bin.id, binCode]
      );

      await commit();
      return { kind: "ok", awardedPoints: pointsEarned, totalKg, newBadges };
    });
  } catch (err) {
    console.error("Scan error:", err);
    return res.status(500).json({ error: "Server error" });
  }

  if (outcome.kind === "not_found") {
    return res.status(404).json({ error: "User not found" });
  }

  if (outcome.kind === "cooldown") {
    await logScanAttempt({
      userId,
      binId: bin.id,
      qrCode: binCode,
      success: false,
      reason: "cooldown",
    });
    res.set("Retry-After", String(outcome.retryAfterSeconds));
    return res.status(429).json({
      error: `Cooldown active for this bin. Please wait ${outcome.retryMinutes} minute(s) before scanning again.`,
      reason: "cooldown",
      retryAfterSeconds: outcome.retryAfterSeconds,
    });
  }

  if (outcome.kind === "daily_limit") {
    await logScanAttempt({
      userId,
      binId: bin.id,
      qrCode: binCode,
      success: false,
      reason: "daily_limit",
    });
    return res.status(429).json({
      error: `Daily limit reached (${limits.dailyLimit} donations per day across all bins).`,
      reason: "daily_limit",
    });
  }

  return res.json({
    success: true,
    awardedPoints: outcome.awardedPoints,
    totalKg: outcome.totalKg,
    newBadges: outcome.newBadges,
  });
});

export default router;
