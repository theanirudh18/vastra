import express from "express";
import { db } from "../config/db.js";

const router = express.Router();

function isValidBinCode(value) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= 50;
}

// GET all bins
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM bins");
    res.json(rows);
  } catch (err) {
    console.error("Error fetching bins:", err);
    res.status(500).json({ error: "Database error" });
  }
});

// GET bin by bin_code  (preferred endpoint)
router.get("/code/:binCode", async (req, res) => {
  const binCode = req.params.binCode;
  if (!isValidBinCode(binCode)) {
    return res.status(400).json({ error: "Invalid bin code" });
  }
  try {
    const [rows] = await db.query("SELECT * FROM bins WHERE bin_code=?", [
      binCode.trim(),
    ]);

    if (!rows.length)
      return res.status(404).json({ error: "Bin not found" });

    res.json(rows[0]);
  } catch (err) {
    console.error("Error fetching bin:", err);
    res.status(500).json({ error: "Database error" });
  }
});

// fallback (optional)
router.get("/:binCode", async (req, res) => {
  const binCode = req.params.binCode;
  if (!isValidBinCode(binCode)) {
    return res.status(400).json({ error: "Invalid bin code" });
  }
  try {
    const [rows] = await db.query("SELECT * FROM bins WHERE bin_code=?", [
      binCode.trim(),
    ]);

    if (!rows.length)
      return res.status(404).json({ error: "Bin not found" });

    res.json(rows[0]);
  } catch (err) {
    console.error("Error fetching bin (fallback):", err);
    res.status(500).json({ error: "Database error" });
  }
});

export default router;
