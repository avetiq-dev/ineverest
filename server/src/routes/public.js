import { Router } from "express";
import { createId } from "@paralleldrive/cuid2";
import { extractIp, isAdCountryAllowed, isBlacklistedIp, parseRequestMeta } from "../lib/geo.js";
import { nowYerevanSql } from "../lib/time.js";
import { detectLocaleFromIp } from "../lib/countryLocale.js";
import { selectAdRow, withCountryUrl } from "../lib/adSelect.js";
import { effectiveCountry } from "../lib/testCountry.js";

export const publicRouter = Router();

function resolveLocale(req, q) {
  return req.tenant.locales.includes(q) ? q : req.tenant.defaultLocale;
}

// --- Site config (locales, default locale, site URL for the current host) --

publicRouter.get("/site-config", (req, res) => {
  const ip = extractIp(req.headers["x-forwarded-for"], req.headers["x-real-ip"], req.socket.remoteAddress);
  const detectedLocale = detectLocaleFromIp(ip, req.tenant.locales, "en");
  res.json({
    locales: req.tenant.locales,
    defaultLocale: req.tenant.defaultLocale,
    siteUrl: req.tenant.siteUrl,
    detectedLocale,
  });
});

// --- Categories -------------------------------------------------------

publicRouter.get("/categories", async (req, res) => {
  const locale = resolveLocale(req, req.query.locale);
  const [rows] = await req.db.query("SELECT id, slug, translations FROM Category ORDER BY createdAt ASC");
  res.json(
    rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.translations[locale]?.name ?? r.translations.en?.name ?? r.translations[req.tenant.defaultLocale]?.name ?? r.slug,
    }))
  );
});

// --- Articles -----------------------------------------------------------

// Admin pre-fills every tenant locale with an (initially empty) content
// object, so a missing translation isn't an absent key — it's a `title: ""`.
// Fall back through locale -> English -> tenant default -> any locale that
// actually has content, so untranslated articles still render instead of
// showing a blank page.
function pickLocaleContent(content, locale, defaultLocale) {
  const hasTitle = (l) => content[l]?.title?.trim();
  const candidates = [locale, "en", defaultLocale, ...Object.keys(content).filter((k) => k !== "images")];
  const found = candidates.find(hasTitle);
  return found ? content[found] : content[defaultLocale] ?? {};
}

function toArticleSummary(row, locale, defaultLocale) {
  const content = row.content;
  const loc = pickLocaleContent(content, locale, defaultLocale);
  return {
    id: row.id,
    slug: row.slug,
    categoryId: row.categoryId,
    title: loc.title,
    intro: loc.intro,
    showImages: !!row.showImages,
    cover: row.showImages ? content.images?.cover ?? null : null,
    createdAt: row.createdAt,
  };
}

publicRouter.get("/articles", async (req, res) => {
  const locale = resolveLocale(req, req.query.locale);
  const categorySlug = req.query.category;
  let sql = `SELECT a.* FROM Article a JOIN Category c ON c.id = a.categoryId WHERE a.published = 1`;
  const params = [];
  if (categorySlug) {
    sql += " AND c.slug = ?";
    params.push(categorySlug);
  }
  sql += " ORDER BY a.createdAt DESC";
  const [rows] = await req.db.query(sql, params);
  res.json(rows.map((r) => toArticleSummary(r, locale, req.tenant.defaultLocale)));
});

publicRouter.get("/articles/:slug", async (req, res) => {
  const locale = resolveLocale(req, req.query.locale);
  const [rows] = await req.db.query(
    `SELECT a.*, c.slug AS categorySlug, c.translations AS categoryTranslations
     FROM Article a JOIN Category c ON c.id = a.categoryId
     WHERE a.slug = ? AND a.published = 1 LIMIT 1`,
    [req.params.slug]
  );
  const row = rows[0];
  if (!row) return res.status(404).json({ error: "Not found" });
  const content = row.content;
  const defaultLocale = req.tenant.defaultLocale;
  const loc = pickLocaleContent(content, locale, defaultLocale);
  res.json({
    id: row.id,
    slug: row.slug,
    title: loc.title,
    intro: loc.intro,
    sections: loc.sections,
    items: loc.items ?? [],
    showImages: !!row.showImages,
    images: row.showImages ? content.images ?? null : null,
    category: {
      slug: row.categorySlug,
      name: row.categoryTranslations[locale]?.name ?? row.categoryTranslations.en?.name ?? row.categoryTranslations[defaultLocale]?.name,
    },
    createdAt: row.createdAt,
  });
});

// --- Ads ------------------------------------------------------------

publicRouter.get("/ads", async (req, res) => {
  const { placement, aspectRatio, locale } = req.query;
  if (!placement) return res.status(400).json({ error: "placement is required" });

  const ip = extractIp(req.headers["x-forwarded-for"], req.headers["x-real-ip"], req.socket.remoteAddress);

  // Country whitelist (Setting.adCountries): visitors outside it get no ads.
  const country = effectiveCountry(req, ip);
  const [settingRows] = await req.db.query("SELECT adCountries FROM Setting WHERE id = 'singleton' LIMIT 1");
  if (!isAdCountryAllowed(settingRows[0]?.adCountries, country)) return res.json(null);

  if (await isBlacklistedIp(req.db, ip)) {
    // Blacklisted visitors (e.g. ad-network reviewers) never see the rewarded
    // overlay at all, and get this one fixed placeholder instead for every
    // other placement (seeded as the "blocked-ip-placeholder" Ad row per tenant).
    if (placement === "rewarded") return res.json(null);
    const [rows] = await req.db.query("SELECT * FROM Ad WHERE id = 'blocked-ip-placeholder' AND active = 1 LIMIT 1");
    if (rows[0]) return res.json(rows[0]);
  }

  // Pick by the visitor's country (dedicated ad -> English general ad ->
  // general ad); the page language no longer affects which ad is chosen.
  const row = await selectAdRow(req.db, { placement, aspectRatio, country });
  res.json(row ?? null);
});

publicRouter.get("/ads/:id", async (req, res) => {
  const [rows] = await req.db.query("SELECT * FROM Ad WHERE id = ? LIMIT 1", [req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: "Not found" });
  res.json(rows[0]);
});

// Other active ads for the same placement/aspectRatio (typically the same
// campaign targeted at other languages) - used by the bridge page to retry a
// different language's partner link when the chosen one turns out to be
// unreachable for the visitor (e.g. blocked by their ISP).
publicRouter.get("/ads/:id/alternates", async (req, res) => {
  const [adRows] = await req.db.query("SELECT placement, aspectRatio FROM Ad WHERE id = ? LIMIT 1", [req.params.id]);
  const ad = adRows[0];
  if (!ad) return res.json([]);
  const [rows] = await req.db.query(
    "SELECT * FROM Ad WHERE placement = ? AND aspectRatio = ? AND active = 1 AND id != ? ORDER BY RAND()",
    [ad.placement, ad.aspectRatio, req.params.id]
  );
  const country = effectiveCountry(req, extractIp(req.headers["x-forwarded-for"], req.headers["x-real-ip"], req.socket.remoteAddress));
  // Ads with no destination URL for this visitor's country can't be an alternate.
  res.json(rows.map((r) => withCountryUrl(r, country)).filter((r) => r.partnerUrl));
});

// --- Settings (public read, used by the overlay ad manager) ------------

publicRouter.get("/settings", async (req, res) => {
  const [rows] = await req.db.query(
    "SELECT rewardedDelaySeconds, rewardedScrollPercent, rewardedRepeatEnabled, rewardedRepeatSeconds FROM Setting WHERE id = 'singleton' LIMIT 1"
  );
  res.json(
    rows[0] ?? {
      rewardedDelaySeconds: 5,
      rewardedScrollPercent: 50,
      rewardedRepeatEnabled: false,
      rewardedRepeatSeconds: 30,
    }
  );
});

// --- Tracking ------------------------------------------------------------

publicRouter.post("/track/visit", async (req, res) => {
  const { path, locale, referrer } = req.body || {};
  const ip = extractIp(req.headers["x-forwarded-for"], req.headers["x-real-ip"], req.socket.remoteAddress);
  const meta = parseRequestMeta(ip, req.headers["user-agent"]);
  const { browser, os, deviceType, country } = meta;
  let visitorId = req.cookies?.visitor_id;
  if (meta.visitorType === "bot") {
    visitorId = `bot:${meta.botName}`.slice(0, 64);
  } else if (!visitorId) {
    visitorId = createId();
    res.cookie("visitor_id", visitorId, { maxAge: 1000 * 60 * 60 * 24 * 365, httpOnly: true, sameSite: "lax" });
  }
  await req.db.query(
    `INSERT INTO Visit (id, visitorId, path, locale, ip, country, browser, os, deviceType, referrer, createdAt,
                        visitorType, botName, botAgent, botCategory, userAgent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [createId(), visitorId, path || "/", resolveLocale(req, locale), ip, country, browser, os, deviceType, referrer || null, nowYerevanSql(),
     meta.visitorType, meta.botName, meta.botAgent, meta.botCategory, meta.userAgent]
  );
  res.json({ ok: true });
});

// Engagement beacon (see public/engage.js): active time on page + max scroll
// depth for a Visit. Values are clamped and only ever grow, so a forged or
// repeated beacon cannot lower or wildly inflate a row.
publicRouter.post("/track/engagement", async (req, res) => {
  const { id, ms, scroll } = req.body || {};
  if (typeof id !== "string" || id.length > 64) return res.status(400).json({ error: "invalid id" });
  const engagedMs = Math.max(0, Math.min(30 * 60 * 1000, Math.round(Number(ms) || 0)));
  const maxScroll = Math.max(0, Math.min(100, Math.round(Number(scroll) || 0)));
  await req.db.query(
    "UPDATE Visit SET engagedMs = GREATEST(COALESCE(engagedMs, 0), ?), maxScroll = GREATEST(COALESCE(maxScroll, 0), ?) WHERE id = ?",
    [engagedMs, maxScroll, id]
  );
  res.status(204).end();
});

publicRouter.post("/track/click", async (req, res) => {
  const { adId, locale, path, placement, clickId } = req.body || {};
  if (!adId) return res.status(400).json({ error: "adId is required" });
  const ip = extractIp(req.headers["x-forwarded-for"], req.headers["x-real-ip"], req.socket.remoteAddress);
  const meta = parseRequestMeta(ip, req.headers["user-agent"]);
  const { browser, os, deviceType, country } = meta;
  let visitorId = req.cookies?.visitor_id;
  if (meta.visitorType === "bot") {
    visitorId = `bot:${meta.botName}`.slice(0, 64);
  } else if (!visitorId) {
    visitorId = createId();
    res.cookie("visitor_id", visitorId, { maxAge: 1000 * 60 * 60 * 24 * 365, httpOnly: true, sameSite: "lax" });
  }
  const id = clickId || createId();
  await req.db.query(
    `INSERT INTO AdClick (id, adId, locale, path, placement, visitorId, ip, country, browser, os, deviceType, createdAt,
                          visitorType, botName, botAgent, botCategory, userAgent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, adId, resolveLocale(req, locale), path || "/", placement || null, visitorId, ip, country, browser, os, deviceType, nowYerevanSql(),
     meta.visitorType, meta.botName, meta.botAgent, meta.botCategory, meta.userAgent]
  );
  res.json({ ok: true, id });
});

// Reports whether an in-app-browser escape scheme (intent://, x-safari-,
// instagram://extbrowser) actually backgrounded the host app (user tapped
// "open") or left it in place (user dismissed the native prompt, or the
// scheme no-op'd). See adLink.js for the visibilitychange/pagehide/blur
// heuristic that decides which outcome to send.
publicRouter.post("/track/click-outcome", async (req, res) => {
  const { clickId, outcome } = req.body || {};
  if (!clickId || !["opened", "declined"].includes(outcome)) {
    return res.status(400).json({ error: "invalid clickId/outcome" });
  }
  await req.db.query("UPDATE AdClick SET escapeOutcome = ? WHERE id = ?", [outcome, clickId]);
  res.json({ ok: true });
});
