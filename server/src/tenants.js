// Tenant registry: one process serves every tenant. The active tenant for a
// public request is resolved from the request's Host header; for admin
// requests it comes from the signed session (see lib/token.js), since the
// admin app lives on its own host and manages every tenant from one login.
export const tenants = {
  main: {
    key: "main",
    label: "Main (ineverest.net)",
    hostnames: ["ineverest.net", "www.ineverest.net"],
    dbName: process.env.MAIN_MYSQL_DATABASE || "ineverest",
    locales: ["hy", "ru", "en"],
    defaultLocale: "hy",
    siteUrl: "https://ineverest.net",
    uploadsSubdir: "main",
  },
  kz: {
    key: "kz",
    label: "Kazakhstan (kz.ineverest.net)",
    hostnames: ["kz.ineverest.net"],
    dbName: process.env.KZ_MYSQL_DATABASE || "ineverest_kz",
    locales: ["kk", "ru"],
    defaultLocale: "kk",
    siteUrl: "https://kz.ineverest.net",
    uploadsSubdir: "kz",
  },
};

export const defaultTenantKey = "main";

// Local dev has no real subdomains, so each tenant also answers on its own
// "<key>.localhost" host (e.g. kz.localhost:4000) — a real Host-header-based
// lookup, not a special case, since browsers/curl resolve *.localhost to
// 127.0.0.1 out of the box.
function devHostnames(tenant) {
  return [`${tenant.key}.localhost`, ...(tenant.key === defaultTenantKey ? ["localhost", "127.0.0.1"] : [])];
}

const hostIndex = new Map();
for (const tenant of Object.values(tenants)) {
  for (const host of [...tenant.hostnames, ...devHostnames(tenant)]) {
    hostIndex.set(host, tenant);
  }
}

export function resolveTenantByHost(hostname) {
  const host = (hostname || "").toLowerCase().split(":")[0];
  return hostIndex.get(host) || null;
}

export function getTenant(key) {
  return tenants[key] || null;
}
