import express from "express";
import { db } from "../config/db.js";

const router = express.Router();

/*
  MAIN LEADERBOARD:
  Shows all users sorted by total donation weight (kg).
  Emails and password hashes are intentionally excluded.
*/
router.get("/", async (req, res) => {
  const rawLimit = req.query?.limit;
  const rawOffset = req.query?.offset;
  const limit =
    rawLimit === undefined || rawLimit === ""
      ? 50
      : Math.min(100, Math.max(1, Number.parseInt(String(rawLimit), 10) || 50));
  const offset =
    rawOffset === undefined || rawOffset === ""
      ? 0
      : Math.max(0, Number.parseInt(String(rawOffset), 10) || 0);

  try {
    const [[countRow]] = await db.query("SELECT COUNT(*) AS total FROM users");
    const [rows] = await db.query(
      `SELECT 
        u.id,
        u.name,
        COALESCE(SUM(d.weight_kg), 0) AS total_kg
      FROM users u
      LEFT JOIN donations d ON u.id = d.user_id
      GROUP BY u.id
      ORDER BY total_kg DESC, u.id ASC
      LIMIT ? OFFSET ?`,
      [limit, offset]
    );

    res.set("X-Total-Count", String(Number(countRow?.total ?? rows.length)));
    res.json(rows);

  } catch (err) {
    console.error("Leaderboard error:", err);
    res.status(500).json({ error: "Database error" });
  }
});

/*
  GLOBAL IMPACT SUMMARY (still required for Impact Page)
*/
router.get("/impact", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM impact LIMIT 1");
    const impact = rows[0] || { total_kg: 0, families_helped: 0, co2_saved_kg: 0 };

    res.json({
      kg: impact.total_kg,
      families: impact.families_helped,
      co2: impact.co2_saved_kg,
      volunteers: 0
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
});

export default router;
