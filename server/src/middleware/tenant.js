import { resolveTenantByHost } from "../tenants.js";
import { getPool } from "../db/pools.js";

// Resolves the tenant for public-facing requests from the Host header —
// the standard subdomain-per-tenant pattern. Admin requests resolve their
// tenant from the session instead (see middleware/auth.js).
export function tenantFromHost(req, res, next) {
  const tenant = resolveTenantByHost(req.hostname);
  if (!tenant) return res.status(404).json({ error: `Unknown host: ${req.hostname}` });
  req.tenant = tenant;
  req.db = getPool(tenant.key);
  next();
}
