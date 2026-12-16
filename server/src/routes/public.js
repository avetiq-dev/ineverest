import { Router } from "express";
import { createId } from "@paralleldrive/cuid2";
import { pool } from "../db/pool.js";
import { locales, isLocale, defaultLocale } from "../lib/i18n.js";
import { extractIp, parseRequestMeta } from "../lib/geo.js";
import { nowYerevanSql } from "../lib/time.js";

export const publicRouter = Router();

function resolveLocale(q) {
  return isLocale(q) ? q : defaultLocale;
}

// --- Categories -------------------------------------------------------

publicRouter.get("/categories", async (req, res) => {
  const locale = resolveLocale(req.query.locale);
  const [rows] = await pool.query("SELECT id, slug, translations FROM Category ORDER BY createdAt ASC");
  res.json(
    rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.translations[locale]?.name ?? r.translations[defaultLocale]?.name ?? r.slug,
    }))
  );
});

// --- Articles -----------------------------------------------------------

function toArticleSummary(row, locale) {
  const content = row.content;
  const loc = content[locale] ?? content[defaultLocale];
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
  const locale = resolveLocale(req.query.locale);
  const categorySlug = req.query.category;
  let sql = `SELECT a.* FROM Article a JOIN Category c ON c.id = a.categoryId WHERE a.published = 1`;
  const params = [];
  if (categorySlug) {
    sql += " AND c.slug = ?";
    params.push(categorySlug);
  }
  sql += " ORDER BY a.createdAt DESC";
  const [rows] = await pool.query(sql, params);
  res.json(rows.map((r) => toArticleSummary(r, locale)));
});

publicRouter.get("/articles/:slug", async (req, res) => {
  const locale = resolveLocale(req.query.locale);
  const [rows] = await pool.query(
    `SELECT a.*, c.slug AS categorySlug, c.translations AS categoryTranslations
     FROM Article a JOIN Category c ON c.id = a.categoryId
     WHERE a.slug = ? AND a.published = 1 LIMIT 1`,
    [req.params.slug]
  );
  const row = rows[0];
  if (!row) return res.status(404).json({ error: "Not found" });
  const content = row.content;
  const loc = content[locale] ?? content[defaultLocale];
  res.json({
    id: row.id,
    slug: row.slug,
    title: loc.title,
    intro: loc.intro,
    sections: loc.sections,
    items: loc.items ?? [],
    showImages: !!row.showImages,
    images: row.showImages ? content.images ?? null : null,
    category: { slug: row.categorySlug, name: row.categoryTranslations[locale]?.name ?? row.categoryTranslations[defaultLocale]?.name },
    createdAt: row.createdAt,
  });
});

// --- Ads ------------------------------------------------------------

publicRouter.get("/ads", async (req, res) => {
  const { placement, aspectRatio } = req.query;
  if (!placement) return res.status(400).json({ error: "placement is required" });
  let sql = "SELECT * FROM Ad WHERE placement = ? AND active = 1";
  const params = [placement];
  if (aspectRatio) {
    sql += " AND aspectRatio = ?";
    params.push(aspectRatio);
  }
  sql += " ORDER BY RAND() LIMIT 1";
  const [rows] = await pool.query(sql, params);
  res.json(rows[0] ?? null);
});

publicRouter.get("/ads/:id", async (req, res) => {
  const [rows] = await pool.query("SELECT * FROM Ad WHERE id = ? LIMIT 1", [req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: "Not found" });
  res.json(rows[0]);
});

// --- Settings (public read, used by the overlay ad manager) ------------

publicRouter.get("/settings", async (_req, res) => {
  const [rows] = await pool.query(
    "SELECT rewardedDelaySeconds, rewardedScrollPercent, rewardedRepeatEnabled, rewardedRepeatSeconds FROM Setting WHERE id = 'singleton' LIMIT 1"
  );
  res.json(rows[0] ?? { rewardedDelaySeconds: 5, rewardedScrollPercent: 50, rewardedRepeatEnabled: false, rewardedRepeatSeconds: 30 });
});

// --- Tracking ------------------------------------------------------------

publicRouter.post("/track/visit", async (req, res) => {
  const { path, locale, referrer } = req.body || {};
  let visitorId = req.cookies?.visitor_id;
  if (!visitorId) {
    visitorId = createId();
    res.cookie("visitor_id", visitorId, { maxAge: 1000 * 60 * 60 * 24 * 365, httpOnly: true, sameSite: "lax" });
  }
  const ip = extractIp(req.headers["x-forwarded-for"], req.headers["x-real-ip"], req.socket.remoteAddress);
  const { browser, os, deviceType, country } = parseRequestMeta(ip, req.headers["user-agent"]);
  await pool.query(
    `INSERT INTO Visit (id, visitorId, path, locale, ip, country, browser, os, deviceType, referrer, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [createId(), visitorId, path || "/", resolveLocale(locale), ip, country, browser, os, deviceType, referrer || null, nowYerevanSql()]
  );
  res.json({ ok: true });
});

publicRouter.post("/track/click", async (req, res) => {
  const { adId, locale, path, placement } = req.body || {};
  if (!adId) return res.status(400).json({ error: "adId is required" });
  let visitorId = req.cookies?.visitor_id;
  if (!visitorId) {
    visitorId = createId();
    res.cookie("visitor_id", visitorId, { maxAge: 1000 * 60 * 60 * 24 * 365, httpOnly: true, sameSite: "lax" });
  }
  const ip = extractIp(req.headers["x-forwarded-for"], req.headers["x-real-ip"], req.socket.remoteAddress);
  const { browser, os, deviceType, country } = parseRequestMeta(ip, req.headers["user-agent"]);
  await pool.query(
    `INSERT INTO AdClick (id, adId, locale, path, placement, visitorId, ip, country, browser, os, deviceType, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [createId(), adId, resolveLocale(locale), path || "/", placement || null, visitorId, ip, country, browser, os, deviceType, nowYerevanSql()]
  );
  res.json({ ok: true });
});

export { locales };
