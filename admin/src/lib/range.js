import { reactive, watch } from "vue";

const KEY = "admin.range.v1";
const DAY = 24 * 60 * 60 * 1000;

// "Today" must be Asia/Yerevan's today (all stored data is Yerevan wall-clock),
// not the browser's, or ranges near midnight would be off by a day.
function yerevanToday() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Yerevan", year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value])
  );
  return `${p.year}-${p.month}-${p.day}`;
}
function shift(day, n) {
  return new Date(new Date(`${day}T00:00:00Z`).getTime() + n * DAY).toISOString().slice(0, 10);
}

export const PRESETS = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "90d", label: "90 days" },
];

export function presetRange(key) {
  const today = yerevanToday();
  switch (key) {
    case "today":
      return { from: today, to: today };
    case "yesterday":
      return { from: shift(today, -1), to: shift(today, -1) };
    case "30d":
      return { from: shift(today, -29), to: today };
    case "90d":
      return { from: shift(today, -89), to: today };
    default:
      return { from: shift(today, -6), to: today };
  }
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved?.preset && saved.preset !== "custom") return { preset: saved.preset, ...presetRange(saved.preset) };
    if (saved?.from && saved?.to) return saved;
  } catch {
    /* ignore corrupt storage */
  }
  return { preset: "7d", ...presetRange("7d") };
}

// One shared range for Dashboard and Bots so switching pages keeps context.
export const range = reactive(load());

watch(range, () => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ preset: range.preset, from: range.from, to: range.to }));
  } catch {
    /* storage may be unavailable */
  }
});

export function setPreset(key) {
  range.preset = key;
  Object.assign(range, presetRange(key));
}
export function setCustom(from, to) {
  range.preset = "custom";
  range.from = from;
  range.to = to;
}
