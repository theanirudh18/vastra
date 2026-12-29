import express from "express";
import { db } from "../config/db.js";
import { getPickupLimits } from "../config/constants.js";
import { requireAuth } from "../middleware/auth.js";
import { getKolkataToday, isTodayOrFutureInKolkata, isValidIsoDate } from "../utils/dates.js";

const router = express.Router();
const PHONE_RE = /^[+\d][\d\s()-]{6,29}$/;

function parseStrictNumber(raw) {
  if (typeof raw === "number") return raw;
  if (typeof raw === "string" && raw.trim() !== "") return Number(raw.trim());
  return NaN;
}

function formatPickupRow(row) {
  return {
    id: row.id,
    address: row.address,
    phone: row.phone,
    estimated_kg: Number(row.estimated_kg),
    preferred_date: String(row.preferred_date).slice(0, 10),
    notes: row.notes,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

// GET /api/pickups/mine — list only the authenticated user's pickup requests
router.get("/mine", requireAuth, async (req, res) => {
  const userId = req.user.id;
  const limits = getPickupLimits();

  try {
    const [rows] = await db.query(
      `SELECT id, address, phone, estimated_kg,
              DATE_FORMAT(preferred_date, '%Y-%m-%d') AS preferred_date,
              notes, status, created_at, updated_at
       FROM pickup_requests
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC`,
      [userId]
    );

    return res.json({
      success: true,
      requests: rows.map(formatPickupRow),
      minKg: limits.minKg,
      maxKg: limits.maxKg,
      maxOpen: limits.maxOpen,
    });
  } catch (err) {
    console.error("Fetch pickups error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

// POST /api/pickups — create a pickup request (no points, badges, or donation row)
router.post("/", requireAuth, async (req, res) => {
  const userId = req.user.id;
  const limits = getPickupLimits();

  const address = typeof req.body?.address === "string" ? req.body.address.trim() : "";
  const phone = typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
  const estimatedKg = parseStrictNumber(req.body?.estimatedKg);
  const preferredDate =
    typeof req.body?.preferredDate === "string" ? req.body.preferredDate.trim() : "";
  const rawNotes = req.body?.notes;
  const notes = typeof rawNotes === "string" ? rawNotes.trim() : "";

  if (!address || address.length > 255) {
    return res.status(400).json({ error: "Address is required (max 255 characters)." });
  }

  const digitCount = phone.replace(/\D/g, "").length;
  if (!PHONE_RE.test(phone) || digitCount < 7 || digitCount > 20 || phone.length > 30) {
    return res.status(400).json({ error: "Please enter a valid phone number (7–20 digits)." });
  }

  const hasValidDecimals = Math.abs(Math.round(estimatedKg * 100) - estimatedKg * 100) < 1e-6;
  if (
    !Number.isFinite(estimatedKg) ||
    estimatedKg < limits.minKg ||
    estimatedKg > limits.maxKg ||
    !hasValidDecimals
  ) {
    return res.status(400).json({
      error: `Estimated weight must be between ${limits.minKg} and ${limits.maxKg} kg (up to 2 decimal places).`,
    });
  }

  if (!isValidIsoDate(preferredDate)) {
    return res.status(400).json({ error: "Preferred date must be a valid YYYY-MM-DD date." });
  }

  if (!isTodayOrFutureInKolkata(preferredDate)) {
    return res.status(400).json({
      error: `Preferred date must be today (${getKolkataToday()} IST) or a future date.`,
    });
  }

  if (notes.length > 500) {
    return res.status(400).json({ error: "Notes must be 500 characters or fewer." });
  }

  const normalizedKg = Number(estimatedKg.toFixed(2));
  let conn;

  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    // Lock the user row so parallel requests cannot bypass the open-request cap.
    const [userRows] = await conn.query("SELECT id FROM users WHERE id = ? FOR UPDATE", [userId]);
    if (!userRows.length) {
      await conn.rollback();
      conn.release();
      conn = null;
      return res.status(404).json({ error: "User not found" });
    }

    const [[openRow]] = await conn.query(
      `SELECT COUNT(*) AS open_count
       FROM pickup_requests
       WHERE user_id = ? AND status IN ('pending', 'scheduled')`,
      [userId]
    );

    if (Number(openRow.open_count) >= limits.maxOpen) {
      await conn.rollback();
      conn.release();
      conn = null;
      return res.status(429).json({
        error: `You already have ${limits.maxOpen} open pickup requests (pending or scheduled). Please wait for one to complete or cancel an open request first.`,
        reason: "max_open_requests",
      });
    }

    const [insertRes] = await conn.query(
      `INSERT INTO pickup_requests
         (user_id, address, phone, estimated_kg, preferred_date, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
      [userId, address, phone, normalizedKg, preferredDate, notes || null]
    );

    const [createdRows] = await conn.query(
      `SELECT id, address, phone, estimated_kg,
              DATE_FORMAT(preferred_date, '%Y-%m-%d') AS preferred_date,
              notes, status, created_at, updated_at
       FROM pickup_requests
       WHERE id = ?`,
      [insertRes.insertId]
    );

    await conn.commit();

    return res.status(201).json({
      success: true,
      request: formatPickupRow(createdRows[0]),
    });
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (rbErr) {
        console.error("Rollback error:", rbErr);
      }
    }
    console.error("Create pickup error:", err);
    return res.status(500).json({ error: "Database error" });
  } finally {
    if (conn) {
      conn.release();
    }
  }
});

// PATCH /api/pickups/:id/cancel — cancel only the authenticated user's own open request
router.patch("/:id/cancel", requireAuth, async (req, res) => {
  const userId = req.user.id;
  const pickupId = Number(req.params.id);

  if (!Number.isInteger(pickupId) || pickupId <= 0) {
    return res.status(400).json({ error: "Invalid pickup request ID." });
  }

  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT id, address, phone, estimated_kg, preferred_date, notes, status, created_at, updated_at
       FROM pickup_requests
       WHERE id = ? AND user_id = ?
       FOR UPDATE`,
      [pickupId, userId]
    );

    // Return 404 for both missing and other users' IDs so IDs cannot be probed.
    if (!rows.length) {
      await conn.rollback();
      conn.release();
      conn = null;
      return res.status(404).json({ error: "Pickup request not found." });
    }

    const current = rows[0];
    if (current.status === "completed" || current.status === "cancelled") {
      await conn.rollback();
      conn.release();
      conn = null;
      return res.status(409).json({
        error: `Cannot cancel a pickup request that is already ${current.status}.`,
      });
    }

    await conn.query("UPDATE pickup_requests SET status = 'cancelled' WHERE id = ? AND user_id = ?", [
      pickupId,
      userId,
    ]);

    const [updatedRows] = await conn.query(
      `SELECT id, address, phone, estimated_kg,
              DATE_FORMAT(preferred_date, '%Y-%m-%d') AS preferred_date,
              notes, status, created_at, updated_at
       FROM pickup_requests
       WHERE id = ? AND user_id = ?`,
      [pickupId, userId]
    );

    await conn.commit();

    return res.json({
      success: true,
      request: formatPickupRow(updatedRows[0]),
    });
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (rbErr) {
        console.error("Rollback error:", rbErr);
      }
    }
    console.error("Cancel pickup error:", err);
    return res.status(500).json({ error: "Database error" });
  } finally {
    if (conn) {
      conn.release();
    }
  }
});

export default router;
