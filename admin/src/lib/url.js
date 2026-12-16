const BASE = (import.meta.env.VITE_BASE_PATH || "/").replace(/\/$/, "");

export function adminHref(path) {
  return `${BASE}${path}`;
}
