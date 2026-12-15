// Server sends createdAt as a "YYYY-MM-DD HH:MM:SS" string that already
// represents Asia/Yerevan (GMT+4) wall-clock time, so we just reformat the
// parts directly instead of parsing through Date (which would assume the
// browser's local timezone and shift the displayed time).
export function formatYerevanDateTime(value) {
  if (!value) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(value);
  if (!match) return "—";
  const [, year, month, day, hour, minute] = match;
  return `${day}/${month}/${year}, ${hour}:${minute}`;
}
