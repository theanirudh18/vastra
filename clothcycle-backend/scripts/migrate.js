import "dotenv/config";
import mysql from "mysql2/promise";
import { BADGE_REWARDS, getDbSslConfig, WEIGHT_BADGES } from "../config/constants.js";

const LEGACY_BADGE_NAMES = ["First Donation", "Eco Supporter", "Dedicated Donor"];

async function columnExists(conn, dbName, table, column) {
  const [rows] = await conn.query(
    `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [dbName, table, column]
  );
  return rows.length > 0;
}

async function getColumnInfo(conn, dbName, table, column) {
  const [rows] = await conn.query(
    `SELECT IS_NULLABLE, COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [dbName, table, column]
  );
  return rows[0] || null;
}

async function indexExists(conn, dbName, table, indexName) {
  const [rows] = await conn.query(
    `SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [dbName, table, indexName]
  );
  return rows.length > 0;
}

async function uniqueIndexOnColumns(conn, dbName, table, columns) {
  const [rows] = await conn.query(
    `SELECT INDEX_NAME, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS cols
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND NON_UNIQUE = 0
     GROUP BY INDEX_NAME`,
    [dbName, table]
  );
  const target = columns.join(",");
  return rows.some((r) => r.cols === target);
}

async function getForeignKeysForColumn(conn, dbName, table, column) {
  const [rows] = await conn.query(
    `SELECT kcu.CONSTRAINT_NAME, rc.DELETE_RULE
     FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE kcu
     JOIN INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS rc
       ON rc.CONSTRAINT_SCHEMA = kcu.TABLE_SCHEMA
      AND rc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME
     WHERE kcu.TABLE_SCHEMA = ? AND kcu.TABLE_NAME = ? AND kcu.COLUMN_NAME = ?
       AND kcu.REFERENCED_TABLE_NAME IS NOT NULL`,
    [dbName, table, column]
  );
  return rows;
}

export async function runMigration(dbName = process.env.DB_NAME) {
  if (!dbName) throw new Error("DB_NAME is required");

  const ssl = getDbSslConfig();
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || "",
    database: dbName,
    ...(ssl ? { ssl } : {}),
  });

  const actions = [];

  try {
    // 1. Rename users.password -> users.password_hash if needed
    const hasPassword = await columnExists(conn, dbName, "users", "password");
    const hasPasswordHash = await columnExists(conn, dbName, "users", "password_hash");
    if (hasPassword && !hasPasswordHash) {
      await conn.query(
        "ALTER TABLE users CHANGE COLUMN password password_hash VARCHAR(255) NOT NULL"
      );
      actions.push("Renamed users.password -> users.password_hash");
    } else if (hasPasswordHash) {
      actions.push("users.password_hash already present");
    } else {
      throw new Error("Neither users.password nor users.password_hash exists");
    }

    // 2. Ensure donations indexes for cooldown & daily-limit queries
    if (!(await indexExists(conn, dbName, "donations", "idx_donations_user_bin_created"))) {
      await conn.query(
        "ALTER TABLE donations ADD INDEX idx_donations_user_bin_created (user_id, bin_id, created_at)"
      );
      actions.push("Added index idx_donations_user_bin_created on donations");
    }
    if (!(await indexExists(conn, dbName, "donations", "idx_donations_user_created"))) {
      await conn.query(
        "ALTER TABLE donations ADD INDEX idx_donations_user_created (user_id, created_at)"
      );
      actions.push("Added index idx_donations_user_created on donations");
    }

    // 3. Update scans table (reason column, nullable bin_id for invalid-bin logs, index)
    if (!(await columnExists(conn, dbName, "scans", "reason"))) {
      await conn.query(
        "ALTER TABLE scans ADD COLUMN reason VARCHAR(100) DEFAULT NULL AFTER success"
      );
      actions.push("Added scans.reason column");
    }

    const binIdInfo = await getColumnInfo(conn, dbName, "scans", "bin_id");
    if (binIdInfo && binIdInfo.IS_NULLABLE === "NO") {
      const fks = await getForeignKeysForColumn(conn, dbName, "scans", "bin_id");
      for (const fk of fks) {
        await conn.query(`ALTER TABLE scans DROP FOREIGN KEY \`${fk.CONSTRAINT_NAME}\``);
      }
      await conn.query("ALTER TABLE scans MODIFY COLUMN bin_id INT NULL");
      await conn.query(
        "ALTER TABLE scans ADD CONSTRAINT fk_scans_bin FOREIGN KEY (bin_id) REFERENCES bins(id) ON DELETE SET NULL"
      );
      actions.push("Made scans.bin_id nullable with ON DELETE SET NULL");
    }

    if (!(await indexExists(conn, dbName, "scans", "idx_scans_user_bin_created"))) {
      await conn.query(
        "ALTER TABLE scans ADD INDEX idx_scans_user_bin_created (user_id, bin_id, created_at)"
      );
      actions.push("Added index idx_scans_user_bin_created on scans");
    }

    // 4. Update badges table schema
    if (!(await columnExists(conn, dbName, "badges", "badge_key"))) {
      await conn.query(
        "ALTER TABLE badges ADD COLUMN badge_key VARCHAR(50) NULL AFTER id"
      );
      actions.push("Added badges.badge_key column");
    }
    if (!(await columnExists(conn, dbName, "badges", "icon"))) {
      await conn.query(
        "ALTER TABLE badges ADD COLUMN icon VARCHAR(16) NOT NULL DEFAULT '' AFTER description"
      );
      actions.push("Added badges.icon column");
    }
    if (!(await columnExists(conn, dbName, "badges", "min_kg"))) {
      await conn.query(
        "ALTER TABLE badges ADD COLUMN min_kg DECIMAL(6,2) NOT NULL DEFAULT 0 AFTER icon"
      );
      actions.push("Added badges.min_kg column");
    }

    // 5. Remove legacy count/point badges (and their user_badges references)
    const [legacyRows] = await conn.query(
      "SELECT id, name FROM badges WHERE name IN (?)",
      [LEGACY_BADGE_NAMES]
    );
    if (legacyRows.length > 0) {
      const legacyIds = legacyRows.map((r) => r.id);
      const [delUb] = await conn.query(
        "DELETE FROM user_badges WHERE badge_id IN (?)",
        [legacyIds]
      );
      await conn.query("DELETE FROM badges WHERE id IN (?)", [legacyIds]);
      actions.push(
        `Removed ${legacyRows.length} legacy badge(s) and ${delUb.affectedRows} legacy user_badges row(s)`
      );
    }

    // Ensure unique index on badges.badge_key
    if (!(await uniqueIndexOnColumns(conn, dbName, "badges", ["badge_key"]))) {
      // Populate any remaining null badge_keys before making NOT NULL UNIQUE
      await conn.query(
        "UPDATE badges SET badge_key = LOWER(REPLACE(name, ' ', '_')) WHERE badge_key IS NULL OR badge_key = ''"
      );
      await conn.query(
        "ALTER TABLE badges MODIFY COLUMN badge_key VARCHAR(50) NOT NULL"
      );
      await conn.query(
        "ALTER TABLE badges ADD UNIQUE KEY uniq_badge_key (badge_key)"
      );
      actions.push("Made badges.badge_key NOT NULL UNIQUE");
    }

    // 6. Upsert the 6 weight-based badges
    for (const badge of WEIGHT_BADGES) {
      await conn.query(
        `INSERT INTO badges (badge_key, name, description, icon, min_kg)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           description = VALUES(description),
           icon = VALUES(icon),
           min_kg = VALUES(min_kg)`,
        [badge.key, badge.name, badge.description, badge.icon, badge.min_kg]
      );
    }
    actions.push(`Upserted ${WEIGHT_BADGES.length} weight-based badges`);

    // 7. Deduplicate user_badges and add unique constraint
    const [dedupRes] = await conn.query(
      `DELETE ub1 FROM user_badges ub1
       JOIN user_badges ub2
         ON ub1.user_id = ub2.user_id
        AND ub1.badge_id = ub2.badge_id
        AND ub1.id > ub2.id`
    );
    if (dedupRes.affectedRows > 0) {
      actions.push(`Removed ${dedupRes.affectedRows} duplicate user_badges row(s)`);
    }

    if (!(await uniqueIndexOnColumns(conn, dbName, "user_badges", ["user_id", "badge_id"]))) {
      await conn.query(
        "ALTER TABLE user_badges ADD UNIQUE KEY uniq_user_badge (user_id, badge_id)"
      );
      actions.push("Added UNIQUE KEY uniq_user_badge (user_id, badge_id)");
    }

    // 8. Backfill user_badges from past donations
    const [userTotals] = await conn.query(
      `SELECT u.id AS user_id, COALESCE(SUM(d.weight_kg), 0) AS total_kg
       FROM users u
       LEFT JOIN donations d ON d.user_id = u.id
       GROUP BY u.id`
    );

    const [allBadges] = await conn.query(
      "SELECT id, badge_key, name, min_kg FROM badges ORDER BY min_kg ASC"
    );

    let backfilled = 0;
    for (const user of userTotals) {
      const totalKg = Number(user.total_kg);
      for (const badge of allBadges) {
        if (totalKg >= Number(badge.min_kg)) {
          const [ins] = await conn.query(
            "INSERT IGNORE INTO user_badges (user_id, badge_id) VALUES (?, ?)",
            [user.user_id, badge.id]
          );
          if (ins.affectedRows > 0) backfilled++;
        }
      }
    }
    actions.push(
      `Backfilled ${backfilled} badge award(s) across ${userTotals.length} user(s)`
    );

    // 9. Ensure pickup_requests table exists
    await conn.query(`
      CREATE TABLE IF NOT EXISTS pickup_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        address VARCHAR(255) NOT NULL,
        phone VARCHAR(30) NOT NULL,
        estimated_kg DECIMAL(6,2) NOT NULL,
        preferred_date DATE NOT NULL,
        notes VARCHAR(500) DEFAULT NULL,
        status ENUM('pending','scheduled','completed','cancelled') NOT NULL DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

        INDEX idx_pickups_user_created (user_id, created_at),
        INDEX idx_pickups_status_date (status, preferred_date),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);
    actions.push("Ensured pickup_requests table exists");

    // 10. Add users.token_version for immediate session revocation on password reset
    if (!(await columnExists(conn, dbName, "users", "token_version"))) {
      await conn.query(
        "ALTER TABLE users ADD COLUMN token_version INT NOT NULL DEFAULT 0 AFTER donations"
      );
      actions.push("Added users.token_version column");
    } else {
      actions.push("users.token_version already present");
    }

    // 11. Ensure password_resets table exists
    await conn.query(`
      CREATE TABLE IF NOT EXISTS password_resets (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        code_hash VARCHAR(255) NOT NULL,
        expires_at DATETIME NOT NULL,
        attempts INT NOT NULL DEFAULT 0,
        used_at DATETIME DEFAULT NULL,
        request_ip VARCHAR(64) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

        INDEX idx_password_resets_user_created (user_id, created_at),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);
    actions.push("Ensured password_resets table exists");

    // 12. Ensure badge_rewards catalog table exists and upsert demo offers
    await conn.query(`
      CREATE TABLE IF NOT EXISTS badge_rewards (
        id INT AUTO_INCREMENT PRIMARY KEY,
        badge_key VARCHAR(50) NOT NULL UNIQUE,
        brand_name VARCHAR(100) NOT NULL,
        offer_title VARCHAR(160) NOT NULL,
        description VARCHAR(255) NOT NULL DEFAULT '',
        terms VARCHAR(255) NOT NULL DEFAULT 'Demo, not redeemable.',
        is_demo BOOLEAN NOT NULL DEFAULT TRUE
      )
    `);
    for (const reward of BADGE_REWARDS) {
      await conn.query(
        `INSERT INTO badge_rewards (badge_key, brand_name, offer_title, description, terms, is_demo)
         VALUES (?, ?, ?, ?, ?, TRUE)
         ON DUPLICATE KEY UPDATE
           brand_name = VALUES(brand_name),
           offer_title = VALUES(offer_title),
           description = VALUES(description),
           terms = VALUES(terms),
           is_demo = VALUES(is_demo)`,
        [
          reward.badge_key,
          reward.brand_name,
          reward.offer_title,
          reward.description,
          reward.terms,
        ]
      );
    }
    actions.push(`Upserted ${BADGE_REWARDS.length} demo badge rewards`);

    // 13. Ensure user_rewards table exists (one claim per user per badge)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS user_rewards (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        badge_id INT NOT NULL,
        badge_key VARCHAR(50) NOT NULL,
        brand_name VARCHAR(100) NOT NULL,
        offer_title VARCHAR(160) NOT NULL,
        coupon_code VARCHAR(32) NOT NULL UNIQUE,
        is_demo BOOLEAN NOT NULL DEFAULT TRUE,
        claimed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

        UNIQUE KEY uniq_user_badge_reward (user_id, badge_id),
        INDEX idx_user_rewards_user_claimed (user_id, claimed_at),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (badge_id) REFERENCES badges(id) ON DELETE CASCADE
      )
    `);
    actions.push("Ensured user_rewards table exists");

    return { dbName, actions, backfilled, usersChecked: userTotals.length };
  } finally {
    await conn.end();
  }
}

// Run when invoked directly via CLI
const isDirectRun = process.argv[1] && process.argv[1].endsWith("migrate.js");
if (isDirectRun) {
  runMigration()
    .then((result) => {
      console.log(`Migration complete for database "${result.dbName}":`);
      for (const a of result.actions) console.log(`  - ${a}`);
    })
    .catch((err) => {
      console.error("Migration failed:", err.message);
      process.exit(1);
    });
}
