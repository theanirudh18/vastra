import "dotenv/config";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import cors from "cors";
import helmet from "helmet";

import { db } from "./config/db.js";
import authRoutes from "./routes/auth.js";
import binRoutes from "./routes/bins.js";
import scanRoutes from "./routes/scan.js";
import leaderboardRoutes from "./routes/leaderboard.js";
import userRoutes from "./routes/user.js";
import pickupRoutes from "./routes/pickups.js";
import rewardRoutes from "./routes/rewards.js";
import {
  getCorsOrigins,
  getPasswordResetLimits,
  getPickupLimits,
  getScanLimits,
  getTrustProxySetting,
} from "./config/constants.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProduction = process.env.NODE_ENV === "production";
const jwtSecret = (process.env.JWT_SECRET || "").trim();

if (!jwtSecret) {
  console.error("FATAL: JWT_SECRET environment variable is required.");
  process.exit(1);
}
if (jwtSecret.length < 32) {
  if (isProduction) {
    console.error("FATAL: JWT_SECRET must be at least 32 characters in production.");
    process.exit(1);
  } else {
    console.warn(
      `WARNING: JWT_SECRET is only ${jwtSecret.length} characters. Use at least 32 random characters in production.`
    );
  }
}

// Validate limit env configuration eagerly at startup
getScanLimits();
getPickupLimits();
getPasswordResetLimits();

const app = express();

app.set("trust proxy", getTrustProxySetting());

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

app.use(
  cors({
    origin: getCorsOrigins(),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  })
);

app.use(express.json({ limit: "100kb" }));

app.get("/", (req, res) => res.send("Vastra backend running"));

app.get("/health", async (req, res) => {
  try {
    await db.query("SELECT 1");
    return res.json({ status: "ok" });
  } catch (err) {
    console.error("Health check DB error:", err.message);
    return res.status(503).json({ status: "degraded", error: "Database unavailable" });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/bins", binRoutes);
app.use("/api/scan", scanRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/user", userRoutes);
app.use("/api/pickups", pickupRoutes);
app.use("/api/rewards", rewardRoutes);

app.use("/qr", express.static(path.join(__dirname, "qr")));

app.use((req, res) => {
  return res.status(404).json({ error: "Not found" });
});

// Global error handler (handles malformed JSON and unexpected errors without leaking internals)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON payload" });
  }
  if (err && err.type === "entity.too.large") {
    return res.status(413).json({ error: "Request payload too large" });
  }
  console.error("Unhandled server error:", err?.message || err);
  return res.status(500).json({ error: "Server error" });
});

const PORT = Number(process.env.PORT || 5001);

const server = app.listen(PORT, () =>
  console.log(`Backend running at http://localhost:${PORT}`)
);

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}. Shutting down gracefully...`);

  const forceTimer = setTimeout(() => {
    console.error("Forced shutdown after timeout.");
    process.exit(1);
  }, 10_000);
  forceTimer.unref?.();

  server.close(async () => {
    try {
      await db.end();
      console.log("Database pool closed.");
      process.exit(0);
    } catch (err) {
      console.error("Error closing database pool:", err.message);
      process.exit(1);
    }
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
