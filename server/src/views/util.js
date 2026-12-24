export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function escapeAttr(str) {
  return escapeHtml(str);
}

export function truncate(str, maxLen = 155) {
  const clean = String(str ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, clean.lastIndexOf(" ", maxLen))}…`;
}

export function adHref(adId, locale) {
  return `/go/${encodeURIComponent(adId)}?lang=${encodeURIComponent(locale)}`;
}

// Mirrors pickLocaleContent in routes/public.js - admin pre-fills every
// tenant locale with an (initially empty) content object, so a missing
// translation isn't an absent key - it's a `title: ""`. Falls back through
// locale -> English -> tenant default -> any locale that actually has
// content, so untranslated articles/categories still render.
export function pickLocaleKey(content, locale, defaultLocale) {
  const hasTitle = (l) => content[l]?.title?.trim();
  const candidates = [locale, "en", defaultLocale, ...Object.keys(content).filter((k) => k !== "images")];
  return candidates.find(hasTitle) ?? null;
}

export function pickLocaleContent(content, locale, defaultLocale) {
  const found = pickLocaleKey(content, locale, defaultLocale);
  return found ? content[found] : content[defaultLocale] ?? {};
}
