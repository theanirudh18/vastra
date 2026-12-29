import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { getPasswordResetLimits } from "../config/constants.js";
import { db } from "../config/db.js";
import { createIpRateLimiter, getClientIp } from "../middleware/rateLimit.js";
import { sendPasswordResetEmail } from "../services/mailer.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_CODE_RE = /^\d{6}$/;
const GENERIC_FORGOT_MESSAGE =
  "If an account exists for that email, we sent a 6-digit reset code.";
const INVALID_RESET_CODE_MESSAGE = "Invalid or expired reset code.";

// Bounded sliding-window tracker for forgot-password requests per IP
// (applies equally to existing and non-existent emails to prevent enumeration).
let resetIpLimiter = null;
let resetIpLimiterKey = "";

function getResetIpLimiter(limits) {
  const key = `${limits.ipMaxPerWindow}:${limits.windowMinutes}`;
  if (!resetIpLimiter || resetIpLimiterKey !== key) {
    resetIpLimiter = createIpRateLimiter({
      windowMs: limits.windowMinutes * 60_000,
      maxRequests: limits.ipMaxPerWindow,
      message: "Too many reset requests. Please try again later.",
    });
    resetIpLimiterKey = key;
  }
  return resetIpLimiter;
}

export function clearResetIpRateLimitsForTests() {
  if (resetIpLimiter) {
    resetIpLimiter.clear();
  }
}

function checkAndRecordIpLimit(ip, limits) {
  return getResetIpLimiter(limits).checkAndRecord(ip);
}

function signAuthToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      tv: Number(user.token_version ?? 0),
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d", algorithm: "HS256" }
  );
}

export const signup = async (req, res) => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!name || !email || !password) {
      return res.status(400).json({ error: "Missing fields" });
    }
    if (name.length > 100) {
      return res.status(400).json({ error: "Name must be 100 characters or fewer" });
    }
    if (!EMAIL_RE.test(email) || email.length > 120) {
      return res.status(400).json({ error: "Invalid email address" });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }
    if (password.length > 128) {
      return res.status(400).json({ error: "Password must be 128 characters or fewer" });
    }

    const [existing] = await db.query(
      "SELECT id FROM users WHERE email = ?",
      [email]
    );
    if (existing.length) {
      return res.status(409).json({ error: "Email already registered" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const [result] = await db.query(
      "INSERT INTO users (name, email, password_hash, points, donations) VALUES (?, ?, ?, ?, ?)",
      [name, email, passwordHash, 0, 0]
    );

    const userId = result.insertId;

    const token = signAuthToken({ id: userId, email, token_version: 0 });

    return res.json({
      success: true,
      token,
      user: {
        id: userId,
        name,
        email,
        points: 0,
        donations: 0,
      },
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Email already registered" });
    }
    console.error("Signup error:", err);
    return res.status(500).json({ error: "Server error" });
  }
};

export const login = async (req, res) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!email || !password) {
      return res.status(400).json({ error: "Missing email or password" });
    }
    if (email.length > 120 || password.length > 128) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const [rows] = await db.query("SELECT * FROM users WHERE email = ?", [email]);
    if (!rows.length) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const user = rows[0];
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const token = signAuthToken(user);

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        points: user.points,
        donations: user.donations,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ error: "Server error" });
  }
};

export const forgotPassword = async (req, res) => {
  const limits = getPasswordResetLimits();
  const ip = getClientIp(req);
  const ipCheck = checkAndRecordIpLimit(ip, limits);
  if (!ipCheck.allowed) {
    res.set("Retry-After", String(ipCheck.retryAfterSeconds));
    return res.status(429).json({
      error: "Too many reset requests. Please try again later.",
      retryAfterSeconds: ipCheck.retryAfterSeconds,
    });
  }

  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!email || !EMAIL_RE.test(email) || email.length > 120) {
    return res.status(400).json({ error: "Please enter a valid email address" });
  }

  let conn;
  let mailPayload = null;

  try {
    const [found] = await db.query(
      "SELECT id, name, email FROM users WHERE email = ?",
      [email]
    );

    if (!found.length) {
      return res.json({ success: true, message: GENERIC_FORGOT_MESSAGE });
    }

    const targetUser = found[0];
    conn = await db.getConnection();
    await conn.beginTransaction();

    // Lock user row to serialize concurrent reset-code requests.
    const [lockedUsers] = await conn.query(
      "SELECT id, name, email FROM users WHERE id = ? FOR UPDATE",
      [targetUser.id]
    );
    if (!lockedUsers.length) {
      await conn.rollback();
      return res.json({ success: true, message: GENERIC_FORGOT_MESSAGE });
    }

    const windowStartEpoch = Math.floor(Date.now() / 1000) - Math.round(limits.windowMinutes * 60);
    const cooldownStartEpoch = Math.floor(Date.now() / 1000) - Math.round(limits.cooldownSeconds);
    const [recentStats] = await conn.query(
      `SELECT
         COUNT(*) AS window_count,
         SUM(CASE WHEN UNIX_TIMESTAMP(created_at) >= ? THEN 1 ELSE 0 END) AS cooldown_count
       FROM password_resets
       WHERE user_id = ?
         AND UNIX_TIMESTAMP(created_at) >= ?`,
      [cooldownStartEpoch, targetUser.id, windowStartEpoch]
    );

    const windowCount = Number(recentStats[0]?.window_count || 0);
    const cooldownCount = Number(recentStats[0]?.cooldown_count || 0);

    // Return the exact same generic response when per-email limits apply (anti-enumeration).
    if (
      (limits.cooldownSeconds > 0 && cooldownCount > 0) ||
      windowCount >= limits.maxRequestsPerWindow
    ) {
      await conn.commit();
      return res.json({ success: true, message: GENERIC_FORGOT_MESSAGE });
    }

    const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
    const codeHash = await bcrypt.hash(code, 10);

    // Invalidate any previous unused codes for this user.
    await conn.query(
      "UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE user_id = ? AND used_at IS NULL",
      [targetUser.id]
    );

    await conn.query(
      `INSERT INTO password_resets (user_id, code_hash, expires_at, request_ip)
       VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? SECOND), ?)`,
      [targetUser.id, codeHash, Math.round(limits.codeTtlMinutes * 60), ip]
    );

    await conn.commit();
    conn.release();
    conn = null;

    mailPayload = {
      to: lockedUsers[0].email,
      name: lockedUsers[0].name,
      code,
      expiresMinutes: limits.codeTtlMinutes,
    };
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch {
        // ignore rollback error
      }
    }
    console.error("Forgot password error:", err.message);
    return res.status(500).json({ error: "Server error" });
  } finally {
    if (conn) conn.release();
  }

  if (mailPayload) {
    try {
      await sendPasswordResetEmail(mailPayload);
    } catch (mailErr) {
      // Do not expose mail delivery failure or account existence to the client.
      console.error("Password reset email delivery error:", mailErr.message);
    }
  }

  return res.json({ success: true, message: GENERIC_FORGOT_MESSAGE });
};

export const resetPassword = async (req, res) => {
  const limits = getPasswordResetLimits();
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
  const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";

  if (!email || !EMAIL_RE.test(email) || email.length > 120) {
    return res.status(400).json({ error: "Please enter a valid email address" });
  }
  if (!RESET_CODE_RE.test(code)) {
    return res.status(400).json({ error: "Reset code must be a 6-digit number" });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: "New password must be at least 6 characters" });
  }
  if (newPassword.length > 128) {
    return res.status(400).json({ error: "New password must be 128 characters or fewer" });
  }

  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    // Lock user row first to serialize concurrent reset attempts.
    const [users] = await conn.query(
      "SELECT id FROM users WHERE email = ? FOR UPDATE",
      [email]
    );
    if (!users.length) {
      await conn.rollback();
      return res.status(400).json({ error: INVALID_RESET_CODE_MESSAGE });
    }

    const userId = users[0].id;
    const [resetRows] = await conn.query(
      `SELECT id, code_hash, attempts, (expires_at <= UTC_TIMESTAMP()) AS is_expired
       FROM password_resets
       WHERE user_id = ? AND used_at IS NULL
       ORDER BY id DESC
       LIMIT 1
       FOR UPDATE`,
      [userId]
    );

    if (!resetRows.length) {
      await conn.rollback();
      return res.status(400).json({ error: INVALID_RESET_CODE_MESSAGE });
    }

    const resetRow = resetRows[0];

    if (Number(resetRow.attempts) >= limits.maxAttempts) {
      await conn.query(
        "UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE id = ?",
        [resetRow.id]
      );
      await conn.commit();
      return res.status(429).json({
        error: "Too many failed attempts. Please request a new reset code.",
      });
    }

    if (Number(resetRow.is_expired) === 1) {
      await conn.query(
        "UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE id = ?",
        [resetRow.id]
      );
      await conn.commit();
      return res.status(400).json({ error: INVALID_RESET_CODE_MESSAGE });
    }

    const match = await bcrypt.compare(code, resetRow.code_hash);
    if (!match) {
      const nextAttempts = Number(resetRow.attempts) + 1;
      const lockedOut = nextAttempts >= limits.maxAttempts;

      if (lockedOut) {
        await conn.query(
          "UPDATE password_resets SET attempts = ?, used_at = UTC_TIMESTAMP() WHERE id = ?",
          [nextAttempts, resetRow.id]
        );
      } else {
        await conn.query(
          "UPDATE password_resets SET attempts = ? WHERE id = ?",
          [nextAttempts, resetRow.id]
        );
      }

      // Persist failed attempt count before responding so rollbacks can never erase it.
      await conn.commit();

      if (lockedOut) {
        return res.status(429).json({
          error: "Too many failed attempts. Please request a new reset code.",
        });
      }
      return res.status(400).json({ error: INVALID_RESET_CODE_MESSAGE });
    }

    const newHash = await bcrypt.hash(newPassword, 10);

    await conn.query(
      "UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?",
      [newHash, userId]
    );
    await conn.query(
      "UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE user_id = ? AND used_at IS NULL",
      [userId]
    );

    await conn.commit();
    return res.json({
      success: true,
      message: "Password updated. Please sign in with your new password.",
    });
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch {
        // ignore rollback error
      }
    }
    console.error("Reset password error:", err.message);
    return res.status(500).json({ error: "Server error" });
  } finally {
    if (conn) conn.release();
  }
};
