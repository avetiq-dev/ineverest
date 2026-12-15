// One-off data import: reads JSON table dumps exported from the old
// Netlify/Postgres database (e.g. via the Neon/Netlify dashboard export
// feature) and inserts them into the new self-hosted MySQL database.
//
// Usage:
//   node scripts/seed-from-export.js /path/to/export/dir
//
// The directory must contain Category.json, Article.json, Ad.json,
// AdClick.json, Visit.json, Setting.json (array-of-rows JSON, same shape
// as the source Postgres tables).
import "dotenv/config";
import fs from "fs";
import path from "path";
import { pool } from "../src/db/pool.js";

const DATE_COLUMNS = new Set(["createdAt", "updatedAt"]);
const JSON_COLUMNS = new Set(["translations", "content"]);

const tables = ["Category", "Article", "Ad", "AdClick", "Visit", "Setting"];

function transform(column, value) {
  if (value === null || value === undefined) return null;
  if (DATE_COLUMNS.has(column) && typeof value === "string") return new Date(value);
  if (JSON_COLUMNS.has(column) && typeof value !== "string") return JSON.stringify(value);
  return value;
}

async function main() {
  const dir = process.argv[2];
  if (!dir) throw new Error("Usage: node scripts/seed-from-export.js /path/to/export/dir");

  for (const table of tables) {
    const file = path.join(dir, `${table}.json`);
    if (!fs.existsSync(file)) {
      console.log(`${table}: no ${table}.json found, skipping`);
      continue;
    }
    const rows = JSON.parse(fs.readFileSync(file, "utf8"));
    console.log(`${table}: ${rows.length} rows`);
    for (const row of rows) {
      const columns = Object.keys(row);
      const values = columns.map((c) => transform(c, row[c]));
      const placeholders = columns.map(() => "?").join(", ");
      const assignments = columns.map((c) => `\`${c}\` = VALUES(\`${c}\`)`).join(", ");
      const sql = `INSERT INTO \`${table}\` (${columns.map((c) => `\`${c}\``).join(", ")}) VALUES (${placeholders})
        ON DUPLICATE KEY UPDATE ${assignments}`;
      await pool.query(sql, values);
    }
  }

  await pool.end();
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
