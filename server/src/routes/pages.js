import { Router } from "express";
import { createId } from "@paralleldrive/cuid2";
import { clientIp, parseRequestMeta, isAdCountryAllowed } from "../lib/geo.js";
import { nowYerevanSql } from "../lib/time.js";
import { localeForCountry } from "../lib/countryLocale.js";
import { effectiveCountry } from "../lib/testCountry.js";
import { withCountryUrl } from "../lib/adSelect.js";
import { t } from "../lib/i18n.js";
import { renderHead, renderLayout } from "../views/layout.js";
import { pickAd } from "../views/ads.js";
import { renderHome } from "../views/home.js";
import { renderCategory } from "../views/category.js";
import { renderArticle } from "../views/article.js";
import { renderPrivacy } from "../views/privacy.js";
import { renderArticlesIndex } from "../views/articles.js";
import { renderQuizzesIndex } from "../views/quizzes.js";
import { renderQuiz } from "../views/quiz.js";
import { renderGoBridge, detectEnv } from "../views/goBridge.js";

export const pagesRouter = Router();

// Express 4 does not catch rejected promises: send them to the error handler
// instead of leaving the request hanging.
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const LOCALE_COOKIE = "locale";
const YEAR_MS = 1000 * 60 * 60 * 24 * 365;

// Language-specific URLs: /es, /es/article/<slug>, ... Strip the prefix so the
// normal routes below match, and remember the explicit language. Anything that
// is not a known tenant locale (/admin, /go, /api, ...) is left alone.
pagesRouter.use((req, res, next) => {
  const m = /^\/([a-z]{2})(?=\/|\?|$)/.exec(req.url);
  if (m && req.tenant.locales.includes(m[1])) {
    req.forcedLocale = m[1];
    const rest = req.url.slice(3);
    req.url = rest.startsWith("/") ? rest : `/${rest}`;
  }
  next();
});

function resolveLocale(req) {
  if (req.forcedLocale) return { locale: req.forcedLocale, isAuto: false };
  const cookieLocale = req.cookies?.[LOCALE_COOKIE];
  if (cookieLocale && req.tenant.locales.includes(cookieLocale)) return { locale: cookieLocale, isAuto: false };
  const ip = clientIp(req);
  return { locale: localeForCountry(effectiveCountry(req, ip), req.tenant.locales, "en"), isAuto: true };
}

function ensureVisitorId(req, res) {
  let visitorId = req.cookies?.visitor_id;
  if (!visitorId) {
    visitorId = createId();
    res.cookie("visitor_id", visitorId, { maxAge: YEAR_MS, httpOnly: true, sameSite: "lax" });
  }
  return visitorId;
}

// Shared per-request setup every page needs: resolved locale, the header's
// category nav, the six fixed/overlay ad placements (mirrors LocaleLayout.vue
// loading them all on mount), rewarded/overlay Settings, and a recorded Visit
// row (done here, server-side, instead of a client POST /api/track/visit).
async function loadLayoutContext(req, res) {
  const { locale, isAuto } = resolveLocale(req);
  const ip = clientIp(req);
  const db = req.db;
  const tenant = req.tenant;

  const meta = parseRequestMeta(ip, req.headers["user-agent"]);
  const { browser, os, deviceType, country: realCountry } = meta;
  // Bots get no cookie (and would all look like new visitors): they share one
  // stable id per crawler so "unique visitors" stays a human metric.
  const visitorId = meta.visitorType === "bot" ? `bot:${meta.botName}`.slice(0, 64) : ensureVisitorId(req, res);
  // Ads/language follow the ?ccc= test override when present; stats below
  // keep the real country.
  const country = effectiveCountry(req, ip);
  const visitId = createId();
  db.query(
    `INSERT INTO Visit (id, visitorId, path, locale, ip, country, browser, os, deviceType, referrer, createdAt,
                        visitorType, botName, botAgent, botCategory, userAgent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [visitId, visitorId, req.path, locale, ip, realCountry, browser, os, deviceType, req.headers.referer || null, nowYerevanSql(),
     meta.visitorType, meta.botName, meta.botAgent, meta.botCategory, meta.userAgent]
  ).catch((err) => console.error("track visit failed", err));

  const [categoryRows] = await db.query("SELECT id, slug, translations FROM Category ORDER BY createdAt ASC");
  const categoriesById = {};
  const categoriesForNav = [];
  for (const r of categoryRows) {
    const name = r.translations[locale]?.name ?? r.translations.en?.name ?? r.translations[tenant.defaultLocale]?.name ?? r.slug;
    categoriesById[r.id] = { slug: r.slug, name };
    categoriesForNav.push({ slug: r.slug, name });
  }

  // Quizzes: their own categories; the header only shows the Quizzes section
  // once at least one quiz is published.
  const [quizCategoryRows] = await db.query("SELECT id, slug, translations FROM QuizCategory ORDER BY createdAt ASC");
  const quizCategoriesById = {};
  for (const r of quizCategoryRows) {
    const name = r.translations[locale]?.name || r.translations.en?.name || r.translations[tenant.defaultLocale]?.name || r.slug;
    quizCategoriesById[r.id] = { slug: r.slug, name };
  }
  const [[quizProbe]] = await db.query("SELECT COUNT(*) AS n FROM Quiz WHERE published = 1");
  const hasQuizzes = Number(quizProbe.n) > 0;

  const [settingsRows] = await db.query(
    "SELECT rewardedDelaySeconds, rewardedScrollPercent, rewardedRepeatEnabled, rewardedRepeatSeconds, adCountries FROM Setting WHERE id = 'singleton' LIMIT 1"
  );
  const settings = settingsRows[0] ?? {
    rewardedDelaySeconds: 5,
    rewardedScrollPercent: 50,
    rewardedRepeatEnabled: false,
    rewardedRepeatSeconds: 30,
  };

  // Country whitelist (Setting.adCountries): visitors outside it get no ads
  // and no placeholders at all, on any placement.
  const adsAllowed = isAdCountryAllowed(settings.adCountries, country);
  const noAd = Promise.resolve(null);
  const [topAd, bottomAd, leftAd, rightAd, fullPageAd, rewardedAd] = await Promise.all([
    adsAllowed ? pickAd(db, ip, "top_anchor", "banner_thin", country) : noAd,
    adsAllowed ? pickAd(db, ip, "bottom_anchor", "banner_wide", country) : noAd,
    adsAllowed ? pickAd(db, ip, "left_sidebar", "portrait", country) : noAd,
    adsAllowed ? pickAd(db, ip, "right_sidebar", "portrait", country) : noAd,
    adsAllowed ? pickAd(db, ip, "full_page", "portrait", country) : noAd,
    adsAllowed ? pickAd(db, ip, "rewarded", "portrait", country) : noAd,
  ]);

  const labels = {
    ad_placeholder: t(locale, "ad_placeholder", tenant.defaultLocale),
    ad_placeholder_sub: t(locale, "ad_placeholder_sub", tenant.defaultLocale),
    ad_close: t(locale, "ad_close", tenant.defaultLocale),
  };

  return {
    locale,
    isAuto,
    // Explicit-language URL (/es/...): links keep the prefix. Unprefixed URL:
    // links stay unprefixed so the geo/cookie auto-detection keeps applying
    // on every page of the visit.
    base: req.forcedLocale ? `/${locale}` : "",
    ip,
    country,
    adsAllowed,
    // Only humans report engagement (time on page / scroll depth).
    visitId: meta.visitorType === "bot" ? null : visitId,
    categoriesById,
    categoriesForNav,
    quizCategoriesById,
    hasQuizzes,
    settings,
    ads: { topAd, bottomAd, leftAd, rightAd, fullPageAd, rewardedAd },
    labels,
  };
}

// The quizzes section never shows the sitewide (article) ads: no top/bottom
// bars, sidebars or full-page/rewarded overlays. A quiz carries its own
// partner block on the result screen instead.
const NO_ADS = { topAd: null, bottomAd: null, leftAd: null, rightAd: null, fullPageAd: null, rewardedAd: null };

function sendPage(req, res, ctx, page) {
  const head = renderHead({
    siteUrl: req.tenant.siteUrl,
    locale: ctx.locale,
    title: page.title,
    description: page.description,
    path: page.path,
    contentLocale: page.contentLocale,
    alternates: page.availableLocales ?? req.tenant.locales,
    image: page.image,
    imageAlt: page.imageAlt,
    type: page.type,
    publishedTime: page.publishedTime,
    modifiedTime: page.modifiedTime,
    section: page.section,
    jsonLd: page.jsonLd,
    noindex: page.noindex,
  });
  const html = renderLayout({
    tenant: req.tenant,
    locale: ctx.locale,
    base: ctx.base,
    ip: ctx.ip,
    isAuto: ctx.isAuto,
    pagePath: req.path,
    activeNav: page.nav,
    hasQuizzes: ctx.hasQuizzes,
    settings: ctx.settings,
    ads: page.nav === "quizzes" ? NO_ADS : ctx.ads,
    adsAllowed: ctx.adsAllowed,
    visitId: ctx.visitId,
    bodyHtml: page.bodyHtml,
    head,
  });
  res.status(page.notFound ? 404 : 200).send(html);
}

pagesRouter.get("/", async (req, res) => {
  const ctx = await loadLayoutContext(req, res);
  const page = await renderHome({ db: req.db, tenant: req.tenant, locale: ctx.locale, base: ctx.base, ip: ctx.ip, country: ctx.country, adsAllowed: ctx.adsAllowed, labels: ctx.labels, categoriesById: ctx.categoriesById, quizCategoriesById: ctx.quizCategoriesById });
  sendPage(req, res, ctx, page);
});

pagesRouter.get("/category/:slug", async (req, res) => {
  const ctx = await loadLayoutContext(req, res);
  const page = await renderCategory({
    db: req.db,
    tenant: req.tenant,
    locale: ctx.locale,
    base: ctx.base,
    ip: ctx.ip,
    country: ctx.country,
    adsAllowed: ctx.adsAllowed,
    labels: ctx.labels,
    slug: req.params.slug,
    categoriesById: ctx.categoriesById,
  });
  sendPage(req, res, ctx, page);
});

pagesRouter.get("/article/:slug", async (req, res) => {
  const ctx = await loadLayoutContext(req, res);
  const page = await renderArticle({ db: req.db, tenant: req.tenant, locale: ctx.locale, base: ctx.base, ip: ctx.ip, country: ctx.country, adsAllowed: ctx.adsAllowed, labels: ctx.labels, slug: req.params.slug });
  // Explicit-language URL for a language the article has no text in: send the
  // visitor (and crawlers) to the language that really has it instead of
  // serving the same text under another language's URL.
  if (req.forcedLocale && !page.notFound && page.contentLocale && page.contentLocale !== ctx.locale) {
    res.redirect(302, `/${page.contentLocale}/article/${encodeURIComponent(req.params.slug)}`);
    return;
  }
  sendPage(req, res, ctx, page);
});

// --- Main sections ---------------------------------------------------------

pagesRouter.get(
  "/articles",
  ah(async (req, res) => {
    const ctx = await loadLayoutContext(req, res);
    const page = await renderArticlesIndex({ db: req.db, tenant: req.tenant, locale: ctx.locale, base: ctx.base, ip: ctx.ip, country: ctx.country, adsAllowed: ctx.adsAllowed, labels: ctx.labels, categoriesById: ctx.categoriesById });
    sendPage(req, res, ctx, page);
  })
);

function quizPageArgs(req, ctx) {
  return { db: req.db, tenant: req.tenant, locale: ctx.locale, base: ctx.base, ip: ctx.ip, country: ctx.country, adsAllowed: ctx.adsAllowed, labels: ctx.labels, quizCategoriesById: ctx.quizCategoriesById };
}

pagesRouter.get(
  "/quizzes",
  ah(async (req, res) => {
    const ctx = await loadLayoutContext(req, res);
    sendPage(req, res, ctx, await renderQuizzesIndex(quizPageArgs(req, ctx)));
  })
);

pagesRouter.get(
  "/quizzes/category/:slug",
  ah(async (req, res) => {
    const ctx = await loadLayoutContext(req, res);
    sendPage(req, res, ctx, await renderQuizzesIndex({ ...quizPageArgs(req, ctx), categorySlug: req.params.slug }));
  })
);

pagesRouter.get(
  "/quiz/:slug",
  ah(async (req, res) => {
    const ctx = await loadLayoutContext(req, res);
    const page = await renderQuiz({ ...quizPageArgs(req, ctx), slug: req.params.slug });
    // Same rule as articles: an explicit-language URL for a language the quiz
    // is not complete in goes to the language that really has it.
    if (req.forcedLocale && !page.notFound && page.contentLocale !== ctx.locale) {
      res.redirect(302, `/${page.contentLocale}/quiz/${encodeURIComponent(req.params.slug)}`);
      return;
    }
    sendPage(req, res, ctx, page);
  })
);

pagesRouter.get("/privacy", async (req, res) => {
  const ctx = await loadLayoutContext(req, res);
  const page = renderPrivacy({ tenant: req.tenant, locale: ctx.locale });
  sendPage(req, res, ctx, page);
});

// Normal link click, full reload, no JS: sets the explicit-override cookie
// (or clears it for "auto") and redirects back to wherever the switcher was
// used from. Mirrors web/src/i18n/index.js's setLocale()/clearSavedLocale().
pagesRouter.get("/set-locale/:code", (req, res) => {
  const code = req.params.code;
  const rawReturn = typeof req.query.return === "string" ? req.query.return : "/";
  const returnPath = rawReturn.startsWith("/") && !rawReturn.startsWith("//") ? rawReturn : "/";

  if (code === "auto" || !req.tenant.locales.includes(code)) {
    res.clearCookie(LOCALE_COOKIE);
  } else {
    res.cookie(LOCALE_COOKIE, code, { maxAge: YEAR_MS, sameSite: "lax" });
  }
  res.redirect(302, returnPath);
});

// Ad redirect bridge. See views/goBridge.js for the in-app-escape vs.
// reachability-checked-redirect split, and public/go-bridge.js for the one
// deliberate client-side exception (the reachability probe itself).
pagesRouter.get("/go/:adId", async (req, res) => {
  const rawLang = req.query.lang;
  const locale = typeof rawLang === "string" && req.tenant.locales.includes(rawLang) ? rawLang : resolveLocale(req).locale;

  const [rows] = await req.db.query("SELECT * FROM Ad WHERE id = ? LIMIT 1", [req.params.adId]);
  const goIp = clientIp(req);
  // Destination follows the visitor's country (or the ?ccc= test override).
  const adRow = withCountryUrl(rows[0] ?? null, effectiveCountry(req, goIp));

  function isSafeUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:";
    } catch {
      return false;
    }
  }

  if (!adRow || !isSafeUrl(adRow.partnerUrl)) {
    res.redirect(302, "/");
    return;
  }

  const alreadyTracked = req.query.tracked === "1";
  if (!alreadyTracked) {
    const ip = clientIp(req);
    const meta = parseRequestMeta(ip, req.headers["user-agent"]);
    const { browser, os, deviceType, country } = meta;
    const visitorId = meta.visitorType === "bot" ? `bot:${meta.botName}`.slice(0, 64) : ensureVisitorId(req, res);
    req.db
      .query(
        `INSERT INTO AdClick (id, adId, locale, path, placement, visitorId, ip, country, browser, os, deviceType, createdAt,
                              visitorType, botName, botAgent, botCategory, userAgent)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [createId(), adRow.id, locale, req.path, adRow.placement, visitorId, ip, country, browser, os, deviceType, nowYerevanSql(),
         meta.visitorType, meta.botName, meta.botAgent, meta.botCategory, meta.userAgent]
      )
      .catch((err) => console.error("track click failed", err));
  }

  const rawSimulate = req.query.simulate;
  const env = detectEnv(req.headers["user-agent"], rawSimulate);

  const hereUrl = new URL(req.originalUrl, req.tenant.siteUrl);
  hereUrl.searchParams.set("tracked", "1");

  const { html } = renderGoBridge({ tenant: req.tenant, locale, env, ad: adRow, hereUrl: hereUrl.toString() });
  res.send(html);
});
