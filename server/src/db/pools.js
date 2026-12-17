import mysql from "mysql2/promise";
import { tenants } from "../tenants.js";

const pools = {};

for (const tenant of Object.values(tenants)) {
  pools[tenant.key] = mysql.createPool({
    host: process.env.MYSQL_HOST || "localhost",
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || "affiliate",
    password: process.env.MYSQL_PASSWORD || "",
    database: tenant.dbName,
    waitForConnections: true,
    connectionLimit: 10,
    decimalNumbers: true,
    // The app and MySQL run on the same trusted host (droplet/localhost), so
    // retrieving the server's RSA key over the loopback connection is safe.
    allowPublicKeyRetrieval: true,
  });
}

export function getPool(tenantKey) {
  const pool = pools[tenantKey];
  if (!pool) throw new Error(`Unknown tenant: ${tenantKey}`);
  return pool;
}

export async function closeAllPools() {
  await Promise.all(Object.values(pools).map((p) => p.end()));
}
