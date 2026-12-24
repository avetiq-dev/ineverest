import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { createId } from "@paralleldrive/cuid2";
import { requireAuth } from "../middleware/auth.js";
import { createSessionToken, checkCredentials, SESSION_COOKIE_NAME } from "../lib/token.js";
import { tenants, getTenant, defaultTenantKey } from "../tenants.js";
import { yerevanDateDaysAgoSql, yerevanDateTimeHoursAgoSql } from "../lib/time.js";
import { compressUploadedImage } from "../lib/imageCompress.js";
import { reportsRouter } from "./reports.js";
import { qualityRouter } from "./quality.js";

export const adminRouter = Router();

const uploadsRoot = path.resolve(process.env.UPLOADS_DIR || "./uploads");
for (const tenant of Object.values(tenants)) {
  fs.mkdirSync(path.join(uploadsRoot, tenant.uploadsSubdir, "ads"), { recursive: true });
  fs.mkdirSync(path.join(uploadsRoot, tenant.uploadsSubdir, "articles"), { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, _file, cb) => cb(null, path.join(uploadsRoot, req.tenant.uploadsSubdir, "ads")),
  filename: (_req, file, cb) => cb(null, `${createId()}${path.extname(file.originalname)}`),
});
const upload = multer({ storage, limits: { fileSize: 8 * 1024 * 1024 } });

const articleStorage = multer.diskStorage({
  destination: (req, _file, cb) => cb(null, path.join(uploadsRoot, req.tenant.uploadsSubdir, "articles")),
  filename: (_req, file, cb) => cb(null, `${createId()}${path.extname(file.originalname)}`),
});
const uploadArticleImage = multer({ storage: articleStorage, limits: { fileSize: 8 * 1024 * 1024 } });

const uploadPathPattern = new RegExp(
  `^/uploads/(${Object.values(tenants)
    .map((t) => t.uploadsSubdir)
    .join("|")})/(ads|articles)/[^/]+$`
);

function isLocalUploadPath(value) {
  return typeof value === "string" && uploadPathPattern.test(value);
}

function findExternalImagePaths(content) {
  const images = content?.images;
  if (!images) return [];
  const bad = [];
  if (images.cover && !isLocalUploadPath(images.cover)) bad.push(images.cover);
  for (const v of images.sections ?? []) if (v && !isLocalUploadPath(v)) bad.push(v);
  for (const v of images.items ?? []) if (v && !isLocalUploadPath(v)) bad.push(v);
  return bad;
}

// --- Auth ----------------------------------------------------------------

adminRouter.post("/login", (req, res) => {
  const { username, password } = req.body || {};
  if (!checkCredentials(username, password)) {
    return res.status(401).json({ error: "Invalid credentials" });
  }
  const token = createSessionToken(username, defaultTenantKey);
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 24 * 30,
  });
  res.json({ ok: true });
});

adminRouter.post("/logout", (_req, res) => {
  res.clearCookie(SESSION_COOKIE_NAME);
  res.json({ ok: true });
});

adminRouter.get("/me", requireAuth, (req, res) => {
  res.json({
    ok: true,
    username: req.adminUsername,
    tenant: req.tenant.key,
    tenants: Object.values(tenants).map((t) => ({ key: t.key, label: t.label })),
    locales: req.tenant.locales,
  });
});

// One admin login manages every tenant; this just re-signs the session
// cookie with a different tenant key so subsequent requests use that
// tenant's connection pool and uploads directory.
adminRouter.put("/tenant", requireAuth, (req, res) => {
  const { tenant: nextKey } = req.body || {};
  const nextTenant = getTenant(nextKey);
  if (!nextTenant) return res.status(400).json({ error: `Unknown tenant: ${nextKey}` });
  const token = createSessionToken(req.adminUsername, nextTenant.key);
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 24 * 30,
  });
  res.json({ ok: true, tenant: nextTenant.key });
});

adminRouter.use(requireAuth);
adminRouter.use("/reports", reportsRouter);
adminRouter.use("/reports", qualityRouter);

// --- Categories ------------------------------------------------------------

adminRouter.get("/categories", async (req, res) => {
  const [rows] = await req.db.query("SELECT * FROM Category ORDER BY createdAt ASC");
  res.json(rows);
});

adminRouter.post("/categories", async (req, res) => {
  const { slug, translations } = req.body || {};
  if (!slug || !translations) return res.status(400).json({ error: "slug and translations are required" });
  const id = createId();
  await req.db.query("INSERT INTO Category (id, slug, translations) VALUES (?, ?, ?)", [id, slug, JSON.stringify(translations)]);
  res.json({ id, slug, translations });
});

adminRouter.put("/categories/:id", async (req, res) => {
  const { slug, translations } = req.body || {};
  await req.db.query("UPDATE Category SET slug = ?, translations = ? WHERE id = ?", [slug, JSON.stringify(translations), req.params.id]);
  res.json({ ok: true });
});

adminRouter.delete("/categories/:id", async (req, res) => {
  await req.db.query("DELETE FROM Category WHERE id = ?", [req.params.id]);
  res.json({ ok: true });
});

// --- Articles --------------------------------------------------------------

adminRouter.get("/articles", async (req, res) => {
  const [rows] = await req.db.query("SELECT * FROM Article ORDER BY createdAt DESC");
  res.json(rows);
});

adminRouter.get("/articles/:id", async (req, res) => {
  const [rows] = await req.db.query("SELECT * FROM Article WHERE id = ? LIMIT 1", [req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: "Not found" });
  res.json(rows[0]);
});

adminRouter.post("/articles", async (req, res) => {
  const { slug, categoryId, content, published = true, showImages = false } = req.body || {};
  if (!slug || !categoryId || !content) return res.status(400).json({ error: "slug, categoryId and content are required" });
  const badImages = findExternalImagePaths(content);
  if (badImages.length) return res.status(400).json({ error: `Images must be uploaded files, not URLs: ${badImages.join(", ")}` });
  const id = createId();
  await req.db.query(
    "INSERT INTO Article (id, slug, categoryId, content, published, showImages) VALUES (?, ?, ?, ?, ?, ?)",
    [id, slug, categoryId, JSON.stringify(content), !!published, !!showImages]
  );
  res.json({ id });
});

adminRouter.put("/articles/:id", async (req, res) => {
  const { slug, categoryId, content, published, showImages } = req.body || {};
  const badImages = findExternalImagePaths(content);
  if (badImages.length) return res.status(400).json({ error: `Images must be uploaded files, not URLs: ${badImages.join(", ")}` });
  await req.db.query(
    "UPDATE Article SET slug = ?, categoryId = ?, content = ?, published = ?, showImages = ? WHERE id = ?",
    [slug, categoryId, JSON.stringify(content), !!published, !!showImages, req.params.id]
  );
  res.json({ ok: true });
});

adminRouter.delete("/articles/:id", async (req, res) => {
  await req.db.query("DELETE FROM Article WHERE id = ?", [req.params.id]);
  res.json({ ok: true });
});

adminRouter.post("/articles/upload", uploadArticleImage.single("image"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "image file is required" });
  await compressUploadedImage(req.file.path, path.extname(req.file.filename));
  res.json({ imageUrl: `/uploads/${req.tenant.uploadsSubdir}/articles/${req.file.filename}` });
});

// --- Ads ---------------------------------------------------------------

adminRouter.get("/ads", async (req, res) => {
  const [rows] = await req.db.query("SELECT * FROM Ad ORDER BY createdAt DESC");
  res.json(
    rows.map((r) => {
      let countryUrls = {};
      try {
        countryUrls = r.countryUrls ? JSON.parse(r.countryUrls) : {};
      } catch {}
      return { ...r, countries: r.countries ? r.countries.split(",") : [], countryUrls };
    })
  );
});

adminRouter.post("/ads/upload", upload.single("image"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "image file is required" });
  await compressUploadedImage(req.file.path, path.extname(req.file.filename));
  res.json({ imageUrl: `/uploads/${req.tenant.uploadsSubdir}/ads/${req.file.filename}` });
});

// Per-locale overrides are `{ [locale]: { imageUrl?, partnerUrl? } }`; either
// field may be omitted to fall back to the ad's default imageUrl/partnerUrl.
// Strips empty entries so an override only exists when it actually overrides
// something.
function sanitizeTranslations(translations) {
  if (!translations || typeof translations !== "object") return null;
  const clean = {};
  for (const [locale, override] of Object.entries(translations)) {
    if (!override || typeof override !== "object") continue;
    const entry = {};
    if (override.imageUrl) {
      if (!isLocalUploadPath(override.imageUrl)) {
        throw new Error(`translations.${locale}.imageUrl must be an uploaded file, not a URL`);
      }
      entry.imageUrl = override.imageUrl;
    }
    if (override.partnerUrl) entry.partnerUrl = override.partnerUrl;
    if (Object.keys(entry).length) clean[locale] = entry;
  }
  return Object.keys(clean).length ? clean : null;
}

// Ad.countries is stored as a comma-separated list of ISO codes. Accepts an
// array (or a comma string). Returns undefined when not provided, false when
// invalid, null when empty, otherwise the normalized string.
function normalizeCountries(input) {
  if (input === undefined) return undefined;
  if (input === null) return null;
  const list = Array.isArray(input) ? input : String(input).split(",");
  const codes = [...new Set(list.map((c) => String(c).trim().toUpperCase()).filter(Boolean))];
  if (codes.some((c) => !/^[A-Z]{2}$/.test(c))) return false;
  return codes.length ? codes.join(",") : null;
}

// Ad.countryUrls: JSON map { "MX": "https://..." } of per-country destination
// URLs (the ad's partnerUrl is the default for countries without one). Same
// return convention as normalizeCountries: undefined = not provided, false =
// invalid, null = empty.
function normalizeCountryUrls(input) {
  if (input === undefined) return undefined;
  if (input === null) return null;
  if (typeof input !== "object" || Array.isArray(input)) return false;
  const clean = {};
  for (const [code, url] of Object.entries(input)) {
    const c = String(code).trim().toUpperCase();
    const u = typeof url === "string" ? url.trim() : "";
    if (!u) continue;
    if (!/^[A-Z]{2}$/.test(c)) return false;
    try {
      if (!["http:", "https:"].includes(new URL(u).protocol)) return false;
    } catch {
      return false;
    }
    clean[c] = u;
  }
  return Object.keys(clean).length ? JSON.stringify(clean) : null;
}

adminRouter.post("/ads", async (req, res) => {
  const {
    imageUrl,
    partnerUrl,
    placement,
    aspectRatio,
    category = "casino",
    locale = null,
    countries,
    countryUrls,
    translations = null,
    active = true,
  } = req.body || {};
  if (!imageUrl || !placement || !aspectRatio) {
    return res.status(400).json({ error: "imageUrl, placement and aspectRatio are required" });
  }
  if (!isLocalUploadPath(imageUrl)) {
    return res.status(400).json({ error: "imageUrl must be an uploaded file, not a URL" });
  }
  const cleanCountries = normalizeCountries(countries);
  if (cleanCountries === false) {
    return res.status(400).json({ error: "countries must be a list of 2-letter ISO codes" });
  }
  const cleanCountryUrls = normalizeCountryUrls(countryUrls);
  if (cleanCountryUrls === false) {
    return res.status(400).json({ error: "countryUrls must map 2-letter ISO codes to http(s) URLs" });
  }
  let cleanTranslations;
  try {
    cleanTranslations = sanitizeTranslations(translations);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
  const id = createId();
  await req.db.query(
    "INSERT INTO Ad (id, imageUrl, partnerUrl, placement, aspectRatio, category, locale, countries, countryUrls, translations, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [id, imageUrl, partnerUrl || "", placement, aspectRatio, category, locale || null, cleanCountries || null, cleanCountryUrls || null, JSON.stringify(cleanTranslations), !!active]
  );
  res.json({ id });
});

adminRouter.put("/ads/:id", async (req, res) => {
  const {
    imageUrl,
    partnerUrl,
    placement,
    aspectRatio,
    category = "casino",
    locale = null,
    countries,
    countryUrls,
    translations = null,
    active,
  } = req.body || {};
  if (imageUrl && !isLocalUploadPath(imageUrl)) {
    return res.status(400).json({ error: "imageUrl must be an uploaded file, not a URL" });
  }
  const cleanCountries = normalizeCountries(countries);
  if (cleanCountries === false) {
    return res.status(400).json({ error: "countries must be a list of 2-letter ISO codes" });
  }
  const cleanCountryUrls = normalizeCountryUrls(countryUrls);
  if (cleanCountryUrls === false) {
    return res.status(400).json({ error: "countryUrls must map 2-letter ISO codes to http(s) URLs" });
  }
  let cleanTranslations;
  try {
    cleanTranslations = sanitizeTranslations(translations);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
  await req.db.query(
    "UPDATE Ad SET imageUrl = ?, partnerUrl = ?, placement = ?, aspectRatio = ?, category = ?, locale = ?, countries = IF(?, ?, countries), countryUrls = IF(?, ?, countryUrls), translations = ?, active = ? WHERE id = ?",
    [imageUrl, partnerUrl || "", placement, aspectRatio, category, locale || null, cleanCountries !== undefined, cleanCountries ?? null, cleanCountryUrls !== undefined, cleanCountryUrls ?? null, JSON.stringify(cleanTranslations), !!active, req.params.id]
  );
  res.json({ ok: true });
});

adminRouter.delete("/ads/:id", async (req, res) => {
  await req.db.query("DELETE FROM Ad WHERE id = ?", [req.params.id]);
  res.json({ ok: true });
});

// --- Settings ------------------------------------------------------------

adminRouter.get("/settings", async (req, res) => {
  const [rows] = await req.db.query(
    "SELECT rewardedDelaySeconds, rewardedScrollPercent, rewardedRepeatEnabled, rewardedRepeatSeconds, blacklistedIps, adCountries FROM Setting WHERE id = 'singleton' LIMIT 1"
  );
  res.json(
    rows[0] ?? {
      rewardedDelaySeconds: 5,
      rewardedScrollPercent: 50,
      rewardedRepeatEnabled: false,
      rewardedRepeatSeconds: 30,
      blacklistedIps: "",
      adCountries: "",
    }
  );
});

adminRouter.put("/settings", async (req, res) => {
  const {
    rewardedDelaySeconds,
    rewardedScrollPercent,
    rewardedRepeatEnabled,
    rewardedRepeatSeconds,
    blacklistedIps = "",
    adCountries,
  } = req.body || {};
  if (typeof rewardedDelaySeconds !== "number" || rewardedDelaySeconds < 0) {
    return res.status(400).json({ error: "rewardedDelaySeconds must be a non-negative number" });
  }
  if (typeof rewardedScrollPercent !== "number" || rewardedScrollPercent < 0 || rewardedScrollPercent > 100) {
    return res.status(400).json({ error: "rewardedScrollPercent must be between 0 and 100" });
  }
  if (typeof rewardedRepeatEnabled !== "boolean") {
    return res.status(400).json({ error: "rewardedRepeatEnabled must be a boolean" });
  }
  if (typeof rewardedRepeatSeconds !== "number" || rewardedRepeatSeconds < 1) {
    return res.status(400).json({ error: "rewardedRepeatSeconds must be at least 1" });
  }
  if (typeof blacklistedIps !== "string") {
    return res.status(400).json({ error: "blacklistedIps must be a string" });
  }
  if (adCountries !== undefined && (typeof adCountries !== "string" || !/^([A-Z]{2}(,[A-Z]{2})*)?$/.test(adCountries))) {
    return res.status(400).json({ error: "adCountries must be comma-separated ISO country codes" });
  }
  await req.db.query(
    "UPDATE Setting SET rewardedDelaySeconds = ?, rewardedScrollPercent = ?, rewardedRepeatEnabled = ?, rewardedRepeatSeconds = ?, blacklistedIps = ? WHERE id = 'singleton'",
    [rewardedDelaySeconds, rewardedScrollPercent, rewardedRepeatEnabled, rewardedRepeatSeconds, blacklistedIps]
  );
  // adCountries is optional so an older admin build that doesn't send it
  // can't wipe the whitelist.
  if (adCountries !== undefined) {
    await req.db.query("UPDATE Setting SET adCountries = ? WHERE id = 'singleton'", [adCountries]);
  }
  res.json({ ok: true });
});

// --- Stats / clicks -----------------------------------------------------

adminRouter.get("/stats", async (req, res) => {
  const [[{ totalVisits }]] = await req.db.query("SELECT COUNT(*) AS totalVisits FROM Visit");
  const [[{ uniqueVisitors }]] = await req.db.query("SELECT COUNT(DISTINCT visitorId) AS uniqueVisitors FROM Visit");
  const [byCountry] = await req.db.query("SELECT country AS name, COUNT(*) AS count FROM Visit GROUP BY country ORDER BY count DESC");
  const [byBrowser] = await req.db.query("SELECT browser AS name, COUNT(*) AS count FROM Visit GROUP BY browser ORDER BY count DESC");
  const [byDevice] = await req.db.query("SELECT deviceType AS name, COUNT(*) AS count FROM Visit GROUP BY deviceType ORDER BY count DESC");
  const [recentVisits] = await req.db.query(
    "SELECT *, DATE_FORMAT(createdAt, '%Y-%m-%d %H:%i:%s') AS createdAt FROM Visit ORDER BY createdAt DESC LIMIT 25"
  );
  const [visitsByDay] = await req.db.query(
    `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d') AS date, COUNT(*) AS count FROM Visit
     WHERE createdAt >= ?
     GROUP BY DATE_FORMAT(createdAt, '%Y-%m-%d') ORDER BY date ASC`,
    [yerevanDateDaysAgoSql(13)]
  );
  const [uniqueVisitsByDay] = await req.db.query(
    `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d') AS date, COUNT(DISTINCT visitorId) AS count FROM Visit
     WHERE createdAt >= ?
     GROUP BY DATE_FORMAT(createdAt, '%Y-%m-%d') ORDER BY date ASC`,
    [yerevanDateDaysAgoSql(13)]
  );
  const [[{ totalClicks }]] = await req.db.query("SELECT COUNT(*) AS totalClicks FROM AdClick");
  const [[{ uniqueClicks }]] = await req.db.query(
    "SELECT COUNT(DISTINCT visitorId) AS uniqueClicks FROM AdClick WHERE visitorId IS NOT NULL"
  );
  const [clicksByDay] = await req.db.query(
    `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d') AS date, COUNT(*) AS count FROM AdClick
     WHERE createdAt >= ?
     GROUP BY DATE_FORMAT(createdAt, '%Y-%m-%d') ORDER BY date ASC`,
    [yerevanDateDaysAgoSql(13)]
  );
  const [uniqueClicksByDay] = await req.db.query(
    `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d') AS date, COUNT(DISTINCT visitorId) AS count FROM AdClick
     WHERE createdAt >= ? AND visitorId IS NOT NULL
     GROUP BY DATE_FORMAT(createdAt, '%Y-%m-%d') ORDER BY date ASC`,
    [yerevanDateDaysAgoSql(13)]
  );
  // How many in-app (FB/Instagram) ad clicks actually escaped to the real
  // browser vs. stayed in-app - see adLink.js for how escapeOutcome is set.
  const [[{ escapeOpened }]] = await req.db.query("SELECT COUNT(*) AS escapeOpened FROM AdClick WHERE escapeOutcome = 'opened'");
  const [[{ escapeDeclined }]] = await req.db.query("SELECT COUNT(*) AS escapeDeclined FROM AdClick WHERE escapeOutcome = 'declined'");
  const [escapeOpenedByDay] = await req.db.query(
    `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d') AS date, COUNT(*) AS count FROM AdClick
     WHERE createdAt >= ? AND escapeOutcome = 'opened'
     GROUP BY DATE_FORMAT(createdAt, '%Y-%m-%d') ORDER BY date ASC`,
    [yerevanDateDaysAgoSql(13)]
  );
  const [escapeDeclinedByDay] = await req.db.query(
    `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d') AS date, COUNT(*) AS count FROM AdClick
     WHERE createdAt >= ? AND escapeOutcome = 'declined'
     GROUP BY DATE_FORMAT(createdAt, '%Y-%m-%d') ORDER BY date ASC`,
    [yerevanDateDaysAgoSql(13)]
  );

  // Same series as above, bucketed by hour over the last 24h instead of by
  // day over the last 14 days - powers the Dashboard's daily/hourly toggle.
  const since24h = yerevanDateTimeHoursAgoSql(23);
  const [visitsByHour] = await req.db.query(
    `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d %H:00') AS date, COUNT(*) AS count FROM Visit
     WHERE createdAt >= ?
     GROUP BY DATE_FORMAT(createdAt, '%Y-%m-%d %H:00') ORDER BY date ASC`,
    [since24h]
  );
  const [uniqueVisitsByHour] = await req.db.query(
    `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d %H:00') AS date, COUNT(DISTINCT visitorId) AS count FROM Visit
     WHERE createdAt >= ?
     GROUP BY DATE_FORMAT(createdAt, '%Y-%m-%d %H:00') ORDER BY date ASC`,
    [since24h]
  );
  const [clicksByHour] = await req.db.query(
    `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d %H:00') AS date, COUNT(*) AS count FROM AdClick
     WHERE createdAt >= ?
     GROUP BY DATE_FORMAT(createdAt, '%Y-%m-%d %H:00') ORDER BY date ASC`,
    [since24h]
  );
  const [uniqueClicksByHour] = await req.db.query(
    `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d %H:00') AS date, COUNT(DISTINCT visitorId) AS count FROM AdClick
     WHERE createdAt >= ? AND visitorId IS NOT NULL
     GROUP BY DATE_FORMAT(createdAt, '%Y-%m-%d %H:00') ORDER BY date ASC`,
    [since24h]
  );
  const [escapeOpenedByHour] = await req.db.query(
    `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d %H:00') AS date, COUNT(*) AS count FROM AdClick
     WHERE createdAt >= ? AND escapeOutcome = 'opened'
     GROUP BY DATE_FORMAT(createdAt, '%Y-%m-%d %H:00') ORDER BY date ASC`,
    [since24h]
  );
  const [escapeDeclinedByHour] = await req.db.query(
    `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d %H:00') AS date, COUNT(*) AS count FROM AdClick
     WHERE createdAt >= ? AND escapeOutcome = 'declined'
     GROUP BY DATE_FORMAT(createdAt, '%Y-%m-%d %H:00') ORDER BY date ASC`,
    [since24h]
  );

  res.json({
    totalVisits,
    uniqueVisitors,
    byCountry,
    byBrowser,
    byDevice,
    recentVisits,
    visitsByDay,
    uniqueVisitsByDay,
    totalClicks,
    uniqueClicks,
    clicksByDay,
    uniqueClicksByDay,
    escapeOpened,
    escapeDeclined,
    escapeOpenedByDay,
    escapeDeclinedByDay,
    visitsByHour,
    uniqueVisitsByHour,
    clicksByHour,
    uniqueClicksByHour,
    escapeOpenedByHour,
    escapeDeclinedByHour,
  });
});

adminRouter.delete("/reports", async (req, res) => {
  await req.db.query("DELETE FROM AdClick");
  await req.db.query("DELETE FROM Visit");
  res.json({ ok: true });
});

// Filters shared by the clicks list and its CSV export.
function clickFilters(query) {
  const where = [];
  const params = [];
  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  if (dateRe.test(query.from || "")) {
    where.push("ac.createdAt >= ?");
    params.push(`${query.from} 00:00:00`);
  }
  if (dateRe.test(query.to || "")) {
    where.push("ac.createdAt < DATE_ADD(?, INTERVAL 1 DAY)");
    params.push(`${query.to} 00:00:00`);
  }
  if (query.adId) {
    where.push("ac.adId = ?");
    params.push(String(query.adId));
  }
  if (/^[A-Za-z]{2}$/.test(query.country || "")) {
    where.push("ac.country = ?");
    params.push(String(query.country).toUpperCase());
  }
  if (query.type === "humans") where.push("(ac.visitorType IS NULL OR ac.visitorType = 'human')");
  else if (query.type === "bots") where.push("ac.visitorType = 'bot'");
  return { sql: where.length ? `WHERE ${where.join(" AND ")}` : "", params };
}

adminRouter.get("/clicks", async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = 50;
  const f = clickFilters(req.query);
  const [[{ total }]] = await req.db.query(`SELECT COUNT(*) AS total FROM AdClick ac ${f.sql}`, f.params);
  const [rows] = await req.db.query(
    `SELECT ac.*, a.imageUrl, a.partnerUrl, a.placement AS adPlacement,
            DATE_FORMAT(ac.createdAt, '%Y-%m-%d %H:%i:%s') AS createdAt
     FROM AdClick ac
     LEFT JOIN Ad a ON a.id = ac.adId
     ${f.sql}
     ORDER BY ac.createdAt DESC LIMIT ? OFFSET ?`,
    [...f.params, pageSize, (page - 1) * pageSize]
  );
  const [countries] = await req.db.query(
    "SELECT DISTINCT country FROM AdClick WHERE country IS NOT NULL AND country <> '' ORDER BY country"
  );
  res.json({ rows, total, page, pageSize, countries: countries.map((c) => c.country) });
});

function csvCell(v) {
  if (v === null || v === undefined) return "";
  let s = String(v);
  // Neutralise spreadsheet formula injection from attacker-controlled fields (User-Agent etc.).
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

adminRouter.get("/clicks/export.csv", async (req, res) => {
  const f = clickFilters(req.query);
  const [rows] = await req.db.query(
    `SELECT DATE_FORMAT(ac.createdAt, '%Y-%m-%d %H:%i:%s') AS createdAt, ac.adId, a.placement AS adPlacement, ac.country,
            ac.locale, ac.path, ac.browser, ac.os, ac.deviceType, ac.ip, COALESCE(ac.visitorType,'human') AS visitorType,
            ac.botName, ac.botAgent, ac.escapeOutcome, ac.userAgent
     FROM AdClick ac LEFT JOIN Ad a ON a.id = ac.adId
     ${f.sql} ORDER BY ac.createdAt DESC LIMIT 50000`,
    f.params
  );
  const cols = ["createdAt", "adId", "adPlacement", "country", "locale", "path", "browser", "os", "deviceType", "ip", "visitorType", "botName", "botAgent", "escapeOutcome", "userAgent"];
  const out = [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="ad-clicks.csv"');
  res.send("\ufeff" + out);
});
