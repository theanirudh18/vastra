import mysql from "mysql2/promise";

const requiredEnv = ["DB_HOST", "DB_USER", "DB_NAME"];
for (const key of requiredEnv) {
  if (!process.env[key] || !String(process.env[key]).trim()) {
    throw new Error(`Missing required database environment variable: ${key}`);
  }
}

const sslRaw = (process.env.DB_SSL || "").trim().toLowerCase();
const sslEnabled = sslRaw === "true" || sslRaw === "1" || sslRaw === "required";
const sslRejectUnauthorized =
  (process.env.DB_SSL_REJECT_UNAUTHORIZED || "true").trim().toLowerCase() !== "false";

export const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  ...(sslEnabled ? { ssl: { rejectUnauthorized: sslRejectUnauthorized } } : {}),
});
