import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import mysql from "mysql2/promise";
import { tenants } from "../tenants.js";
import { getPool, closeAllPools } from "./pools.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function ensureDatabase(dbName) {
  const conn = await mysql.createConnection({
    host: process.env.MYSQL_HOST || "localhost",
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || "affiliate",
    password: process.env.MYSQL_PASSWORD || "",
    allowPublicKeyRetrieval: true,
  });
  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    console.log(`Ensured database \`${dbName}\` exists`);
  } finally {
    await conn.end();
  }
}

async function migrateTenant(tenant, statements) {
  await ensureDatabase(tenant.dbName);
  const pool = getPool(tenant.key);
  const conn = await pool.getConnection();
  try {
    for (const statement of statements) {
      await conn.query(statement);
    }
    console.log(`[${tenant.key}] Applied ${statements.length} statements from schema.sql`);
  } finally {
    conn.release();
  }
}

async function main() {
  const sql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  const statements = sql
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const tenant of Object.values(tenants)) {
    await migrateTenant(tenant, statements);
  }

  await closeAllPools();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
