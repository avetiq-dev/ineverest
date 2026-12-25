import { tenants } from "../tenants.js";

// Only files this server stored itself (/uploads/<tenant>/{ads,articles}/<file>)
// are accepted as image references in admin payloads - never arbitrary URLs.
const uploadPathPattern = new RegExp(
  `^/uploads/(${Object.values(tenants)
    .map((t) => t.uploadsSubdir)
    .join("|")})/(ads|articles)/[^/]+$`
);

export function isLocalUploadPath(value) {
  return typeof value === "string" && uploadPathPattern.test(value);
}
