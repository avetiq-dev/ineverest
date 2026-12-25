import fs from "fs";
import path from "path";
import { escapeHtml } from "./util.js";
import { t } from "../lib/i18n.js";
import { renderFixedAd } from "./ads.js";
import { fbPixelSnippet } from "../lib/fbPixel.js";
import { alternateLinks, localePath } from "../lib/seo.js";

const SITE_NAME = "InEverest";

// Cache-busting version for /styles.css so it can be cached "immutable".
let STYLES_VERSION = "1";
try {
  STYLES_VERSION = String(Math.floor(fs.statSync(path.resolve(process.cwd(), "public/styles.css")).mtimeMs / 1000));
} catch {}

// Open Graph wants language_TERRITORY ("es_ES"), not a bare language code.
const OG_LOCALES = {
  ru: "ru_RU", en: "en_US", es: "es_ES", pt: "pt_BR", hi: "hi_IN", uz: "uz_UZ", uk: "uk_UA", ky: "ky_KG",
  tg: "tg_TJ", az: "az_AZ", hy: "hy_AM", ro: "ro_RO", tr: "tr_TR", id: "id_ID", bn: "bn_BD", th: "th_TH",
  km: "km_KH", si: "si_LK", ur: "ur_PK", ms: "ms_MY", ko: "ko_KR", ja: "ja_JP", vi: "vi_VN", ne: "ne_NP",
  ar: "ar_AR", zh: "zh_CN",
};
const RTL_LOCALES = new Set(["ar", "ur"]);
const TOP_ANCHOR_HEIGHT_PX = 96;
const BOTTOM_ANCHOR_HEIGHT_PX = 96;

// Flag emoji per locale, same mapping as the old LanguageSwitcher.vue - a
// visual hint only, the text label is always the uppercase locale code.
const FLAGS = {
  hy: "🇦🇲", ru: "🇷🇺", en: "🇬🇧", uz: "🇺🇿", uk: "🇺🇦", ky: "🇰🇬", tg: "🇹🇯",
  az: "🇦🇿", ro: "🇷🇴", tr: "🇹🇷", es: "🇪🇸", pt: "🇵🇹", id: "🇮🇩",
  bn: "🇧🇩", th: "🇹🇭", km: "🇰🇭", si: "🇱🇰", ur: "🇵🇰", ms: "🇲🇾",
  ko: "🇰🇷", ja: "🇯🇵", vi: "🇻🇳", hi: "🇮🇳", ne: "🇳🇵", ar: "🇶🇦", zh: "🇲🇴",
};

// `path` is the language-neutral page path ("" for home, "/article/<slug>"...);
// `contentLocale` the language the text is in (canonical points at that
// language's URL), `alternates` the languages the page exists in (hreflang).
export function renderHead({ siteUrl, locale, title, description, path, contentLocale, alternates, image, imageAlt, type = "website", jsonLd, noindex, publishedTime, modifiedTime, section }) {
  const canonical = `${siteUrl}${localePath(contentLocale || locale, path)}`;
  const hreflangTags = noindex
    ? ""
    : alternateLinks(siteUrl, path, alternates || [])
        .map((a) => `    <link rel="alternate" hreflang="${a.hreflang}" href="${escapeHtml(a.href)}" />\n`)
        .join("");
  const jsonLdBlocks = (Array.isArray(jsonLd) ? jsonLd : jsonLd ? [jsonLd] : [])
    .map((j) => `    <script type="application/ld+json">${JSON.stringify(j).replace(/</g, "\\u003c")}<\/script>\n`)
    .join("");
  const absoluteImage = image ? (image.startsWith("http") ? image : `${siteUrl}${image}`) : null;
  const docLocale = contentLocale || locale;
  const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
  const articleMeta =
    type === "article"
      ? `${publishedTime ? `    <meta property="article:published_time" content="${new Date(publishedTime).toISOString()}" />\n` : ""}${
          modifiedTime ? `    <meta property="article:modified_time" content="${new Date(modifiedTime).toISOString()}" />\n` : ""
        }${section ? `    <meta property="article:section" content="${escapeHtml(section)}" />\n` : ""}`
      : "";
  return `<!doctype html>
<html lang="${docLocale}"${RTL_LOCALES.has(docLocale) ? ' dir="rtl"' : ""} class="dark h-full antialiased">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(fullTitle)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="robots" content="${noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large, max-snippet:-1"}" />
    <meta name="theme-color" content="#112935" />
    <link rel="canonical" href="${canonical}" />
${hreflangTags}    <link rel="icon" type="image/x-icon" href="/favicon.ico" />
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
    <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/site.webmanifest" />
    <link rel="stylesheet" href="/styles.css?v=${STYLES_VERSION}" />
    <meta property="og:site_name" content="${SITE_NAME}" />
    <meta property="og:locale" content="${OG_LOCALES[docLocale] || docLocale}" />
    <meta property="og:type" content="${type}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${canonical}" />
${absoluteImage ? `    <meta property="og:image" content="${escapeHtml(absoluteImage)}" />\n    <meta property="og:image:alt" content="${escapeHtml(imageAlt || title)}" />\n` : ""}${articleMeta}    <meta name="twitter:card" content="${absoluteImage ? "summary_large_image" : "summary"}" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
${absoluteImage ? `    <meta name="twitter:image" content="${escapeHtml(absoluteImage)}" />\n` : ""}${jsonLdBlocks}    <style>
      /* Pure-CSS dismiss for fixed ad slots (no JS): checking the hidden
         checkbox hides its paired ad wrapper via the general sibling combinator. */
      input[id^="dismiss-"]:checked ~ [data-fixed-ad] { display: none !important; }
    </style>
    ${fbPixelSnippet()}
  </head>`;
}

function renderLanguageSwitcher({ locale, tenantLocales, isAuto, pagePath }) {
  const ret = encodeURIComponent(pagePath || "/");
  const items = tenantLocales
    .map((l) => {
      const active = !isAuto && l === locale;
      return `<li><a href="/${l}${pagePath === "/" ? "" : pagePath || ""}" class="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-left hover:bg-slate-50 dark:hover:bg-slate-700 ${active ? "font-semibold text-indigo-600 dark:text-indigo-400" : "text-slate-600 dark:text-slate-300"}"><span>${FLAGS[l] || ""}</span><span>${l.toUpperCase()}</span></a></li>`;
    })
    .join("");
  return `
    <details class="relative">
      <summary class="list-none flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 bg-transparent border border-slate-300 dark:border-slate-600 rounded-md px-2 py-1 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
        <span>${FLAGS[locale] || ""}</span>
        <span>${locale.toUpperCase()}</span>
        ${isAuto ? `<span class="text-[10px] text-slate-400 dark:text-slate-500">(auto)</span>` : ""}
      </summary>
      <ul class="absolute right-0 mt-1 w-32 max-h-80 overflow-y-auto bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-md shadow-lg py-1 z-50">
        <li><a href="/set-locale/auto?return=${ret}" class="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-left hover:bg-slate-50 dark:hover:bg-slate-700 ${isAuto ? "font-semibold text-indigo-600 dark:text-indigo-400" : "text-slate-600 dark:text-slate-300"}"><span>🌐</span><span>Auto</span></a></li>
        ${items}
      </ul>
    </details>`;
}

function renderHeader({ locale, base, labels, hasTopAd, tenantLocales, isAuto, pagePath, activeNav, hasQuizzes }) {
  // Two main sections. Quizzes only appear once one is published.
  const sections = [
    { key: "articles", href: `${base}/articles`, label: labels.nav_articles },
    ...(hasQuizzes ? [{ key: "quizzes", href: `${base}/quizzes`, label: labels.nav_quizzes }] : []),
  ];
  const desktopClass = (active) =>
    `px-3 py-2 rounded-md transition-colors ${active ? "text-white bg-white/10" : "hover:text-indigo-700 hover:bg-indigo-50 dark:hover:text-indigo-400 dark:hover:bg-slate-800"}`;
  const navLinks = sections
    .map((x) => `<a href="${x.href}"${activeNav === x.key ? ' aria-current="page"' : ""} class="${desktopClass(activeNav === x.key)}">${escapeHtml(x.label)}</a>`)
    .join("");
  const mobileLinkClass = "block px-4 py-3 rounded-lg text-base font-semibold text-slate-200 hover:bg-white/10 active:bg-white/10 transition-colors";
  const mobileLinks = sections
    .map((x) => `<a href="${x.href}" class="${mobileLinkClass}${activeNav === x.key ? " bg-white/10" : ""}">${escapeHtml(x.label)}</a>`)
    .join("");
  return `
    ${hasTopAd ? `<div style="height:${TOP_ANCHOR_HEIGHT_PX}px" aria-hidden="true"></div>` : ""}
    <header class="sticky z-30 bg-[#0c1c24]/90 backdrop-blur-md border-b border-white/10" style="top:${hasTopAd ? TOP_ANCHOR_HEIGHT_PX : 0}px">
      <div class="h-[3px] bg-gradient-to-r from-indigo-600 via-violet-500 to-indigo-600"></div>
      <div class="max-w-6xl mx-auto px-4">
        <div class="flex items-center justify-between h-16 md:h-20 gap-4">
          <a href="${base || "/"}" class="flex items-center shrink-0">
            <img src="/logo.png" alt="${escapeHtml(labels.siteName)}" class="h-9 md:h-8 w-auto dark:hidden" />
            <img src="/logo-dark.png" alt="${escapeHtml(labels.siteName)}" class="h-9 md:h-8 w-auto hidden dark:block" />
          </a>
          <nav class="hidden md:flex items-center gap-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
            <a href="${base || "/"}"${activeNav === "home" ? ' aria-current="page"' : ""} class="${desktopClass(activeNav === "home")}">${escapeHtml(labels.nav_home)}</a>
            ${navLinks}
          </nav>
          <div class="flex items-center gap-3">
            ${renderLanguageSwitcher({ locale, tenantLocales, isAuto, pagePath })}
            <div class="h-5 w-px bg-slate-200 dark:bg-slate-700 hidden md:block"></div>
            <details class="md:hidden group">
              <summary class="list-none [&::-webkit-details-marker]:hidden p-2 rounded-lg text-slate-200 hover:bg-white/10 cursor-pointer select-none" aria-label="Menu">
                <svg class="group-open:hidden" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M3 12h18M3 18h18" stroke-linecap="round" /></svg>
                <svg class="hidden group-open:block" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18" stroke-linecap="round" /></svg>
              </summary>
              <div class="absolute left-0 right-0 top-full bg-[#0c1c24] border-b border-white/10 shadow-xl">
                <nav class="max-w-6xl mx-auto flex flex-col gap-1 p-3">
                  <a href="${base || "/"}" class="${mobileLinkClass}">${escapeHtml(labels.nav_home)}</a>
                  ${mobileLinks}
                  <div class="my-1 border-t border-white/10"></div>
                  <a href="${base}/privacy" class="block px-4 py-3 rounded-lg text-sm font-medium text-slate-400 hover:bg-white/10 transition-colors">${escapeHtml(labels.nav_privacy)}</a>
                </nav>
              </div>
            </details>
          </div>
        </div>
      </div>
    </header>`;
}

function renderFooter({ locale, base, labels }) {
  const year = new Date().getFullYear();
  return `
    <footer class="mt-auto bg-slate-900 text-slate-300">
      <div class="max-w-6xl mx-auto px-4 py-8 flex flex-col md:flex-row items-center justify-between gap-4">
        <p class="text-sm">&copy; ${year} ${escapeHtml(labels.siteName)}. ${escapeHtml(labels.footer_rights)}</p>
        <a href="${base}/privacy" class="text-sm hover:text-white underline">${escapeHtml(labels.footer_privacy)}</a>
      </div>
    </footer>`;
}

// Full-page interstitial + rewarded-ad overlay shell. Empty/hidden on first
// paint; ad-overlay.js (the one deliberate client-side exception - timing and
// scroll-depth gating can't be computed server-side) fills it in and reveals
// it according to Settings.rewardedDelaySeconds / rewardedScrollPercent, and
// re-fetches a fresh rewarded ad via one `/api/ads` call if repeat is enabled.
function renderOverlayShell({ fullPageAd, rewardedAd, settings, locale, labels }) {
  const config = {
    fullPageAd,
    rewardedAd,
    locale,
    label: labels.ad_placeholder,
    closeLabel: labels.ad_close,
    rewardedDelaySeconds: settings.rewardedDelaySeconds,
    rewardedScrollPercent: settings.rewardedScrollPercent,
    rewardedRepeatEnabled: !!settings.rewardedRepeatEnabled,
    rewardedRepeatSeconds: settings.rewardedRepeatSeconds,
  };
  return `
    <div id="ad-overlay-root"></div>
    <script type="application/json" id="ad-overlay-config">${JSON.stringify(config)}<\/script>
    <script src="/ad-link.js"><\/script>
    <script src="/ad-overlay.js"><\/script>`;
}

// Wraps page-specific body HTML with the shared header/footer/fixed-ads/
// overlay chrome that every page carried via LocaleLayout.vue.
export function renderLayout({ tenant, locale, base, ip, isAuto, pagePath, activeNav, hasQuizzes, settings, ads, bodyHtml, head, visitId }) {
  const labels = {
    siteName: t(locale, "siteName", tenant.defaultLocale),
    nav_home: t(locale, "nav_home", tenant.defaultLocale),
    nav_articles: t(locale, "nav_articles", tenant.defaultLocale),
    nav_quizzes: t(locale, "nav_quizzes", tenant.defaultLocale),
    nav_privacy: t(locale, "nav_privacy", tenant.defaultLocale),
    footer_rights: t(locale, "footer_rights", tenant.defaultLocale),
    footer_privacy: t(locale, "footer_privacy", tenant.defaultLocale),
    ad_placeholder: t(locale, "ad_placeholder", tenant.defaultLocale),
    ad_close: t(locale, "ad_close", tenant.defaultLocale),
  };
  const hasTopAd = !!ads.topAd;
  return `${head}
  <body class="min-h-full flex flex-col">
    <div class="flex flex-col min-h-screen" style="padding-bottom:${ads.bottomAd ? BOTTOM_ANCHOR_HEIGHT_PX : 0}px">
      ${renderFixedAd("top_anchor", ads.topAd, locale, labels)}
      ${renderHeader({ locale, base, labels, hasTopAd, tenantLocales: tenant.locales, isAuto, pagePath, activeNav, hasQuizzes })}
      <main class="flex-1 w-full max-w-6xl mx-auto px-4 py-8">
        ${bodyHtml}
      </main>
      ${renderFooter({ locale, base, labels })}
      ${renderFixedAd("bottom_anchor", ads.bottomAd, locale, labels)}
      ${renderFixedAd("left_sidebar", ads.leftAd, locale, labels)}
      ${renderFixedAd("right_sidebar", ads.rightAd, locale, labels)}
      ${renderOverlayShell({ fullPageAd: ads.fullPageAd, rewardedAd: ads.rewardedAd, settings, locale, labels })}
    </div>
    ${visitId ? `<script src="/engage.js" data-visit="${escapeHtml(visitId)}" defer></script>` : ""}
  </body>
</html>`;
}
