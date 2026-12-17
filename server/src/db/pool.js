// One-off scripts (seed-from-export.js, migrate-from-postgres.js) only ever
// operate on the main tenant's database, so they keep using this singleton.
// Request-handling code must use req.db (see middleware/tenant.js) instead.
import { getPool } from "./pools.js";

export const pool = getPool("main");
