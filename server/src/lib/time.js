// All tracking events (Visit, AdClick) are stored and read as Asia/Yerevan
// (GMT+4, no DST) wall-clock values, independent of the host/MySQL system
// timezone, so dates never shift between dev and production environments.
const YEREVAN_TZ = "Asia/Yerevan";

function partsOf(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: YEREVAN_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.map((p) => [p.type, p.value]));
}

export function formatYerevanSql(date) {
  const p = partsOf(date);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

export function nowYerevanSql() {
  return formatYerevanSql(new Date());
}

export function yerevanDateDaysAgoSql(days) {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const p = partsOf(d);
  return `${p.year}-${p.month}-${p.day}`;
}

export function yerevanDateTimeHoursAgoSql(hours) {
  return formatYerevanSql(new Date(Date.now() - hours * 60 * 60 * 1000));
}
