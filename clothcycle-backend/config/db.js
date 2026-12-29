import mysql from "mysql2/promise";
import { getDbSslConfig } from "./constants.js";

const requiredEnv = ["DB_HOST", "DB_USER", "DB_NAME"];
for (const key of requiredEnv) {
  if (!process.env[key] || !String(process.env[key]).trim()) {
    throw new Error(`Missing required database environment variable: ${key}`);
  }
}

const ssl = getDbSslConfig();

export const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  ...(ssl ? { ssl } : {}),
});

const ISOLATION_SQL = new Map([
  ["READ-UNCOMMITTED", "READ UNCOMMITTED"],
  ["READ-COMMITTED", "READ COMMITTED"],
  ["REPEATABLE-READ", "REPEATABLE READ"],
  ["SERIALIZABLE", "SERIALIZABLE"],
]);

/**
 * Runs a callback inside a READ COMMITTED transaction so reads performed after
 * acquiring row locks (e.g. SELECT ... FOR UPDATE on users) always observe the
 * latest committed rows on BOTH MySQL 8 and TiDB Cloud Starter.
 *
 * Uses SET SESSION (not one-shot SET TRANSACTION) because TiDB ignores one-shot
 * isolation changes, then restores the previous session level before releasing.
 */
export async function withReadCommittedTransaction(callback) {
  const conn = await db.getConnection();
  let settled = false;
  let prevIsoSql = null;

  const commit = async () => {
    if (settled) return;
    await conn.commit();
    settled = true;
  };

  const rollback = async () => {
    if (settled) return;
    await conn.rollback();
    settled = true;
  };

  try {
    const [[isoRow]] = await conn.query("SELECT @@transaction_isolation AS iso");
    const currentIso = String(isoRow?.iso || "").toUpperCase();
    if (currentIso !== "READ-COMMITTED") {
      prevIsoSql = ISOLATION_SQL.get(currentIso) ?? null;
      await conn.query("SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED");
    }

    await conn.beginTransaction();
    const result = await callback(conn, { commit, rollback });
    if (!settled) {
      await conn.commit();
      settled = true;
    }
    return result;
  } catch (err) {
    if (!settled) {
      try {
        await conn.rollback();
      } catch (rbErr) {
        console.error("Rollback error:", rbErr);
      }
      settled = true;
    }
    throw err;
  } finally {
    if (prevIsoSql) {
      try {
        await conn.query(`SET SESSION TRANSACTION ISOLATION LEVEL ${prevIsoSql}`);
      } catch {
        // ignore restore error on broken connection
      }
    }
    conn.release();
  }
}
