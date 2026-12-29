import jwt from "jsonwebtoken";
import { db } from "../config/db.js";

export async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required" });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: "Authentication required" });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }

  const userId = Number(payload?.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(401).json({ error: "Invalid token payload" });
  }

  const tokenVersion = Number.isInteger(payload?.tv) ? payload.tv : null;
  if (tokenVersion === null) {
    return res.status(401).json({ error: "Session expired. Please sign in again." });
  }

  try {
    const [rows] = await db.query(
      "SELECT token_version FROM users WHERE id = ?",
      [userId]
    );
    if (!rows.length || Number(rows[0].token_version) !== tokenVersion) {
      return res.status(401).json({ error: "Session expired. Please sign in again." });
    }
    req.user = { id: userId, email: payload.email };
    return next();
  } catch (err) {
    console.error("Auth check error:", err);
    return res.status(500).json({ error: "Server error" });
  }
}
