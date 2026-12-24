const nf = new Intl.NumberFormat("en-US");
export const num = (n) => nf.format(Number(n) || 0);

export function compact(n) {
  const v = Number(n) || 0;
  return v >= 10000 ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v) : nf.format(v);
}

export function percent(part, whole, digits = 1) {
  return whole > 0 ? `${((part / whole) * 100).toFixed(digits)}%` : "0%";
}

// Relative change vs the previous period. Returns null when there is no
// baseline to compare against (avoids a meaningless "+∞%").
export function delta(current, previous) {
  const c = Number(current) || 0;
  const p = Number(previous) || 0;
  if (!p) return c ? { pct: null, dir: "up", label: "new" } : null;
  const pct = ((c - p) / p) * 100;
  return { pct, dir: pct > 0.05 ? "up" : pct < -0.05 ? "down" : "flat", label: `${pct > 0 ? "+" : ""}${pct.toFixed(Math.abs(pct) >= 100 ? 0 : 1)}%` };
}

let regionNames = null;
try {
  regionNames = new Intl.DisplayNames(["en"], { type: "region" });
} catch {
  regionNames = null;
}

export function countryName(code) {
  if (!code || code === "??") return "Unknown";
  try {
    return regionNames?.of(code) || code;
  } catch {
    return code;
  }
}

export function flag(code) {
  if (!code || !/^[A-Za-z]{2}$/.test(code)) return "🌐";
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 127397 + c.charCodeAt(0)));
}

export const PLACEMENT_LABELS = {
  in_content: "In content",
  top_anchor: "Top anchor",
  bottom_anchor: "Bottom anchor",
  left_sidebar: "Left sidebar",
  right_sidebar: "Right sidebar",
  full_page: "Full page",
  rewarded: "Rewarded",
  unknown: "Not recorded",
};
export const placementLabel = (p) => PLACEMENT_LABELS[p] ?? p ?? "—";

export function shortDate(value) {
  if (!value) return "";
  if (value.includes(" ")) return value.slice(11, 16);
  const d = new Date(`${value}T00:00:00`);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function longDate(value) {
  if (!value) return "";
  const d = new Date(`${value.slice(0, 10)}T00:00:00`);
  const day = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  return value.includes(" ") ? `${day}, ${value.slice(11, 16)}` : day;
}
