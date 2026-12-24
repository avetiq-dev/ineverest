import { fbPixelSnippet } from "../lib/fbPixel.js";
import { t } from "../lib/i18n.js";
import { escapeHtml } from "./util.js";

// User agents of the built-in browsers in the Facebook, Messenger and
// Instagram apps - mirrors web/src/pages/GoBridgePage.vue's detect(). The
// server reads the exact same User-Agent header the client would read from
// navigator.userAgent, so this decision (which escape scheme to use, or none)
// can be made at render time instead of client-side.
const IN_APP_RE = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|FBSV|Messenger|Instagram/i;
const SIMULATABLE_ENVS = ["in_app_android", "in_app_ios", "in_app_instagram_ios", "in_app_other", "browser"];

export function detectEnv(userAgent, simulate) {
  if (simulate && SIMULATABLE_ENVS.includes(simulate)) return simulate;
  const ua = userAgent || "";
  if (!IN_APP_RE.test(ua)) return "browser";
  if (/Android/i.test(ua)) return "in_app_android";
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return /Instagram/i.test(ua) ? "in_app_instagram_ios" : "in_app_ios";
  }
  return "in_app_other";
}

function partnerLogoUrl(partnerUrl) {
  try {
    const host = new URL(partnerUrl).hostname;
    return `https://www.google.com/s2/favicons?sz=128&domain=${encodeURIComponent(host)}`;
  } catch {
    return null;
  }
}

// Builds the escape-scheme navigation for in-app browsers. `here` is the
// current (already-tracked) bridge URL - escaping re-opens it in the real
// browser, which on next load takes the "browser" branch below and does the
// reachability-checked redirect to the actual partner link.
function escapeScript(env, hereUrl) {
  if (env === "in_app_android") {
    const url = new URL(hereUrl);
    const intent =
      `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=https;` +
      `action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;` +
      `package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(hereUrl)};end`;
    return `location.href=${JSON.stringify(intent)};`;
  }
  if (env === "in_app_instagram_ios") {
    return `location.href=${JSON.stringify(`instagram://extbrowser/?url=${encodeURIComponent(hereUrl)}`)};`;
  }
  if (env === "in_app_ios") {
    return `location.href=${JSON.stringify(`x-safari-${hereUrl}`)};`;
  }
  return `window.open(${JSON.stringify(hereUrl)}, "_blank");`;
}

export function renderGoBridge({ tenant, locale, env, ad, hereUrl }) {
  const title = t(locale, "go_redirect_title", tenant.defaultLocale) || "Redirecting…";
  const spinner = `<div class="w-8 h-8 rounded-full border-4 border-slate-300 border-t-slate-700 animate-spin"></div>`;

  if (env.startsWith("in_app")) {
    return {
      bodyOnly: true,
      html: `<!doctype html>
<html lang="${locale}"><head><meta charset="UTF-8" /><meta name="robots" content="noindex, nofollow" /><title>${escapeHtml(title)}</title><link rel="stylesheet" href="/styles.css" /></head>
<body>
  <div class="flex-1 flex items-center justify-center bg-slate-100 p-4 min-h-screen">${spinner}</div>
  <script>${escapeScript(env, hereUrl)}<\/script>
</body></html>`,
    };
  }

  const logo = partnerLogoUrl(ad.partnerUrl);
  const config = { adId: ad.id, partnerUrl: ad.partnerUrl, backupUrl: ad.backupUrl || null, locale };
  return {
    bodyOnly: true,
    html: `<!doctype html>
<html lang="${locale}"><head><meta charset="UTF-8" /><meta name="robots" content="noindex, nofollow" /><title>${escapeHtml(title)}</title><link rel="stylesheet" href="/styles.css" />${fbPixelSnippet({ addToCartAdId: ad.id })}</head>
<body>
  <div class="flex-1 flex items-center justify-center bg-slate-100 p-4 min-h-screen">
    <div class="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl text-center flex flex-col items-center gap-4">
      <div class="flex items-center gap-3">
        <img src="/go-logo.jpeg" alt="" class="h-24 w-auto max-w-[140px] object-contain" />
        <svg class="h-7 w-10 text-blue-500 animate-pulse" viewBox="0 0 48 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M2 12H44M44 12L33 2M44 12L33 22" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
        ${logo ? `<img src="${escapeHtml(logo)}" alt="" class="h-12 w-12 object-contain rounded-lg" />` : ""}
      </div>
      ${spinner}
      <h1 class="text-xl font-bold text-slate-900">${escapeHtml(title)}</h1>
    </div>
  </div>
  <script type="application/json" id="go-bridge-config">${JSON.stringify(config)}<\/script>
  <script src="/go-bridge.js"><\/script>
</body></html>`,
  };
}
