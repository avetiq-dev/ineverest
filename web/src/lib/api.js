const API_BASE = import.meta.env.VITE_API_BASE || "/api";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    if (res.status === 404) return null;
    throw new Error(`API error ${res.status} on ${path}`);
  }
  return res.json();
}

export function getCategories(locale) {
  return request(`/categories?locale=${encodeURIComponent(locale)}`);
}

export function getArticles(locale, categorySlug) {
  const params = new URLSearchParams({ locale });
  if (categorySlug) params.set("category", categorySlug);
  return request(`/articles?${params.toString()}`);
}

export function getArticle(slug, locale) {
  return request(`/articles/${encodeURIComponent(slug)}?locale=${encodeURIComponent(locale)}`);
}

export function getAd(placement, aspectRatio, locale) {
  const params = new URLSearchParams({ placement });
  if (aspectRatio) params.set("aspectRatio", aspectRatio);
  if (locale) params.set("locale", locale);
  return request(`/ads?${params.toString()}`);
}

export function getAdById(id, locale) {
  const params = locale ? `?locale=${encodeURIComponent(locale)}` : "";
  return request(`/ads/${encodeURIComponent(id)}${params}`);
}

export function getAdAlternates(id, locale) {
  const params = locale ? `?locale=${encodeURIComponent(locale)}` : "";
  return request(`/ads/${encodeURIComponent(id)}/alternates${params}`);
}

export function getSettings() {
  return request("/settings");
}

export function trackVisit(path, locale, referrer) {
  return request("/track/visit", {
    method: "POST",
    body: JSON.stringify({ path, locale, referrer }),
  }).catch(() => {});
}

export function trackClick(adId, locale, path, placement, clickId) {
  return request("/track/click", {
    method: "POST",
    body: JSON.stringify({ adId, locale, path, placement, clickId }),
  }).catch(() => {});
}

// Fired from a visibilitychange/pagehide/blur listener, i.e. right as the
// page may be backgrounding or unloading - sendBeacon (unlike fetch) is
// built to still deliver in that moment.
export function trackClickOutcome(clickId, outcome) {
  const url = `${API_BASE}/track/click-outcome`;
  const body = JSON.stringify({ clickId, outcome });
  if (navigator.sendBeacon) {
    const blob = new Blob([body], { type: "application/json" });
    if (navigator.sendBeacon(url, blob)) return;
  }
  fetch(url, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
}
