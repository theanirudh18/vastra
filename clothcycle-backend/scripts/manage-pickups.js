import "dotenv/config";
import mysql from "mysql2/promise";
import { getDbSslConfig } from "../config/constants.js";

const VALID_STATUSES = ["pending", "scheduled", "completed", "cancelled"];

function printUsage() {
  console.log("Usage:");
  console.log("  npm run pickup -- list");
  console.log("  npm run pickup -- set <id> <pending|scheduled|completed|cancelled>");
}

async function main() {
  const [command, rawId, rawStatus] = process.argv.slice(2);
  if (!command || command === "--help" || command === "-h") {
    printUsage();
    process.exit(command ? 0 : 1);
  }

  for (const key of ["DB_HOST", "DB_USER", "DB_NAME"]) {
    if (!process.env[key] || !String(process.env[key]).trim()) {
      console.error(`Missing required environment variable: ${key}`);
      process.exit(1);
    }
  }

  const dbName = process.env.DB_NAME;
  const ssl = getDbSslConfig();
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || "",
    database: dbName,
    ...(ssl ? { ssl } : {}),
  });

  try {
    if (command === "list") {
      const [rows] = await conn.query(
        `SELECT p.id, p.status, DATE_FORMAT(p.preferred_date, '%Y-%m-%d') AS preferred_date,
                p.estimated_kg, p.phone, u.name AS user_name, u.email AS user_email, p.address
         FROM pickup_requests p
         JOIN users u ON u.id = p.user_id
         ORDER BY p.created_at DESC, p.id DESC`
      );
      if (rows.length === 0) {
        console.log(`No pickup requests in "${dbName}".`);
      } else {
        console.table(rows);
      }
      return;
    }

    if (command === "set") {
      const id = Number(rawId);
      const status = typeof rawStatus === "string" ? rawStatus.trim().toLowerCase() : "";

      if (!Number.isInteger(id) || id <= 0) {
        console.error(`Invalid pickup request ID: ${rawId}`);
        printUsage();
        process.exit(1);
      }
      if (!VALID_STATUSES.includes(status)) {
        console.error(`Invalid status "${rawStatus}". Must be one of: ${VALID_STATUSES.join(", ")}`);
        printUsage();
        process.exit(1);
      }

      const [existing] = await conn.query(
        `SELECT id, user_id, status, DATE_FORMAT(preferred_date, '%Y-%m-%d') AS preferred_date, estimated_kg
         FROM pickup_requests WHERE id = ?`,
        [id]
      );
      if (!existing.length) {
        console.error(`Pickup request #${id} not found in "${dbName}".`);
        process.exit(1);
      }

      const before = existing[0];
      await conn.query("UPDATE pickup_requests SET status = ? WHERE id = ?", [status, id]);
      console.log(
        `Updated pickup request #${id} in "${dbName}": ${before.status} -> ${status} (preferred_date=${before.preferred_date}, estimated_kg=${before.estimated_kg})`
      );
      return;
    }

    console.error(`Unknown command: ${command}`);
    printUsage();
    process.exit(1);
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error("Pickup CLI error:", err.message);
  process.exit(1);
});
