// One-off data migration: reads everything out of the old Netlify/Postgres
// database (read-only credential is fine, we only SELECT) and inserts it into
// the new self-hosted MySQL database defined by MYSQL_* env vars.
//
// Usage:
//   NETLIFY_DB_URL=postgres://... MYSQL_HOST=... node scripts/migrate-from-postgres.js
import "dotenv/config";
import pg from "pg";
import { pool as mysqlPool } from "../src/db/pool.js";

async function main() {
  const pgUrl = process.env.NETLIFY_DB_URL;
  if (!pgUrl) throw new Error("NETLIFY_DB_URL is required to read the source Postgres database");
  const pgClient = new pg.Client({ connectionString: pgUrl });
  await pgClient.connect();

  const tables = [
    { name: "Category", jsonCols: ["translations"] },
    { name: "Article", jsonCols: ["content"] },
    { name: "Ad", jsonCols: [] },
    { name: "AdClick", jsonCols: [] },
    { name: "Visit", jsonCols: [] },
    { name: "Setting", jsonCols: [] },
  ];

  for (const table of tables) {
    const { rows } = await pgClient.query(`SELECT * FROM "${table.name}"`);
    console.log(`${table.name}: ${rows.length} rows`);
    for (const row of rows) {
      const columns = Object.keys(row);
      const values = columns.map((c) => {
        const v = row[c];
        if (table.jsonCols.includes(c) && typeof v === "string") return v; // already JSON text
        if (v instanceof Date) return v;
        return v;
      });
      const placeholders = columns.map(() => "?").join(", ");
      const assignments = columns.map((c) => `${c} = VALUES(${c})`).join(", ");
      const sql = `INSERT INTO \`${table.name}\` (${columns.map((c) => `\`${c}\``).join(", ")}) VALUES (${placeholders})
        ON DUPLICATE KEY UPDATE ${assignments}`;
      await mysqlPool.query(sql, values);
    }
  }

  await pgClient.end();
  await mysqlPool.end();
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
