import { trackClick, trackClickOutcome } from "./api.js";

/**
 * Link used by every ad on the site. It points to the /go bridge page instead
 * of the partner directly, so visitors inside the Facebook/Instagram in-app
 * browser can be asked to open the link in their real browser first.
 */
export function adHref(adId, locale) {
  return `/go/${encodeURIComponent(adId)}?lang=${encodeURIComponent(locale)}`;
}

// User agents of the built-in browsers in the Facebook, Messenger and Instagram apps.
const IN_APP_RE = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|FBSV|Messenger|Instagram/i;

function detectInApp() {
  const ua = navigator.userAgent || "";
  if (!IN_APP_RE.test(ua)) return null;
  // intent:// is resolved by Android itself, outside the webview's JS sandbox,
  // so it works the same for Instagram as it does for Facebook/Messenger.
  if (/Android/i.test(ua)) return "in_app_android";
  if (/iPhone|iPad|iPod/i.test(ua)) {
    // Instagram's iOS webview no longer honors x-safari-*, but it does honor
    // its own native external-browser deep link host.
    return /Instagram/i.test(ua) ? "in_app_instagram_ios" : "in_app_ios";
  }
  return "in_app_other";
}

function parseAdHref(href) {
  const url = new URL(href, window.location.origin);
  const match = url.pathname.match(/^\/go\/([^/]+)/);
  if (!match) return null;
  return { adId: decodeURIComponent(match[1]), locale: url.searchParams.get("lang") };
}

// Escape schemes (intent://, x-safari-, instagram://extbrowser) hand off to
// the OS, which may show the host app a native "open in browser?" prompt the
// user can decline. If the prompt is accepted the OS backgrounds the in-app
// browser, which we observe as a visibilitychange/pagehide/blur; if nothing
// fires within the timeout, the user stayed in-app (declined, or the scheme
// silently failed).
const ESCAPE_OUTCOME_TIMEOUT_MS = 2500;

function watchEscapeOutcome(clickId) {
  let settled = false;
  function settle(outcome) {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("pagehide", onHide);
    window.removeEventListener("blur", onHide);
    trackClickOutcome(clickId, outcome);
  }
  function onHide() {
    settle("opened");
  }
  function onVisibilityChange() {
    if (document.visibilityState === "hidden") onHide();
  }
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("pagehide", onHide);
  window.addEventListener("blur", onHide);
  const timer = setTimeout(() => settle("declined"), ESCAPE_OUTCOME_TIMEOUT_MS);
}

/**
 * Opens an ad link. Inside a Facebook/Instagram in-app browser this fires the
 * external-browser intent/scheme directly from the current page, without any
 * navigation of our own, so the app stays exactly where it is until the real
 * browser takes over. Outside an in-app browser it just navigates to href,
 * where the /go bridge page shows the partner-redirect timer.
 */
export function openAdLink(href) {
  const kind = detectInApp();
  const target = new URL(href, window.location.origin);
  const parsed = parseAdHref(href);

  // Tag the escape target as already-tracked so landing on the /go bridge
  // page (in the real browser, once the escape succeeds) doesn't record a
  // second click for the one tap that got us there.
  let clickId = null;
  if (parsed) {
    clickId = crypto.randomUUID();
    trackClick(parsed.adId, parsed.locale, window.location.pathname, undefined, clickId);
    target.searchParams.set("tracked", "1");
  }
  const targetUrl = target.toString();

  if (kind === "in_app_android") {
    window.location.href =
      `intent://${target.host}${target.pathname}${target.search}#Intent;scheme=https;` +
      `action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;` +
      `package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(targetUrl)};end`;
    if (clickId) watchEscapeOutcome(clickId);
  } else if (kind === "in_app_instagram_ios") {
    window.location.href = `instagram://extbrowser/?url=${encodeURIComponent(targetUrl)}`;
    if (clickId) watchEscapeOutcome(clickId);
  } else if (kind === "in_app_ios") {
    window.location.href = `x-safari-${targetUrl}`;
    if (clickId) watchEscapeOutcome(clickId);
  } else if (kind === "in_app_other") {
    window.open(targetUrl, "_blank");
  } else {
    window.location.href = targetUrl;
  }
}

export function handleAdClick(event, href) {
  if (!detectInApp()) return;
  event.preventDefault();
  openAdLink(href);
}
