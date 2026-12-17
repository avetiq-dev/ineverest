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

/**
 * Opens an ad link. Inside a Facebook/Instagram in-app browser this fires the
 * external-browser intent/scheme directly from the current page, without any
 * navigation of our own, so the app stays exactly where it is until the real
 * browser takes over. Outside an in-app browser it just navigates to href,
 * where the /go bridge page shows the partner-redirect timer.
 */
export function openAdLink(href) {
  const kind = detectInApp();
  const target = new URL(href, window.location.origin).toString();
  if (kind === "in_app_android") {
    const url = new URL(target);
    window.location.href =
      `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=https;` +
      `action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;` +
      `package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(target)};end`;
  } else if (kind === "in_app_instagram_ios") {
    window.location.href = `instagram://extbrowser/?url=${encodeURIComponent(target)}`;
  } else if (kind === "in_app_ios") {
    window.location.href = `x-safari-${target}`;
  } else if (kind === "in_app_other") {
    window.open(target, "_blank");
  } else {
    window.location.href = target;
  }
}

export function handleAdClick(event, href) {
  if (!detectInApp()) return;
  event.preventDefault();
  openAdLink(href);
}
