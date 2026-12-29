import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";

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

if (!process.env.JWT_SECRET || !process.env.JWT_SECRET.trim()) {
  console.error("FATAL: JWT_SECRET environment variable is required.");
  process.exit(1);
}

// Validate limit env configuration eagerly at startup
getScanLimits();
getPickupLimits();
getPasswordResetLimits();

const app = express();

app.set("trust proxy", getTrustProxySetting());

app.use(helmet());

app.use(
  cors({
    origin: getCorsOrigins(),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  })
);

app.use(express.json());

app.get("/", (req, res) => res.send("ClothCycle backend running"));

app.use("/api/auth", authRoutes);
app.use("/api/bins", binRoutes);
app.use("/api/scan", scanRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/user", userRoutes);
app.use("/api/pickups", pickupRoutes);
app.use("/api/rewards", rewardRoutes);

app.use("/qr", express.static("qr"));

const PORT = Number(process.env.PORT || 5001);

app.listen(PORT, () =>
  console.log(`Backend running at http://localhost:${PORT}`)
);
