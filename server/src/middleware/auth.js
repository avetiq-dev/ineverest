import { SESSION_COOKIE_NAME, verifySessionToken } from "../lib/token.js";
import { getTenant, defaultTenantKey } from "../tenants.js";
import { getPool } from "../db/pools.js";

export function requireAuth(req, res, next) {
  const token = req.cookies?.[SESSION_COOKIE_NAME];
  const session = token && verifySessionToken(token);
  if (!session) return res.status(401).json({ error: "Unauthorized" });

  const tenant = getTenant(session.tenant) || getTenant(defaultTenantKey);
  req.adminUsername = session.username;
  req.tenant = tenant;
  req.db = getPool(tenant.key);
  next();
}
