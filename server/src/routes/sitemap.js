import { Router } from "express";
import { alternateLinks, localePath } from "../lib/seo.js";
import { isLocaleComplete } from "../lib/quiz.js";

export const sitemapRouter = Router();

function xml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}


function hasText(content, l) {
  return !!content?.[l]?.title?.trim();
}

// Built from the DB on demand and cached in memory, so new/updated articles
// and translations appear in the sitemaps automatically (within CACHE_MS).
const CACHE_MS = 10 * 60 * 1000;
const cache = new Map(); // siteUrl -> { at, data }

async function loadSiteData(req) {
  const key = req.tenant.siteUrl;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;

  const [articles] = await req.db.query(
    "SELECT slug, content, createdAt, updatedAt FROM Article WHERE published = 1 ORDER BY createdAt DESC"
  );
  const [categories] = await req.db.query("SELECT slug FROM Category ORDER BY createdAt ASC");
  const [quizzes] = await req.db.query("SELECT slug, content, categoryId, createdAt, updatedAt FROM Quiz WHERE published = 1 ORDER BY createdAt DESC");
  const [quizCategories] = await req.db.query("SELECT id, slug FROM QuizCategory ORDER BY createdAt ASC");
  const data = { articles, categories, quizzes, quizCategories, builtAt: new Date() };
  cache.set(key, { at: Date.now(), data });
  return data;
}

// Entries (one <url> per page) for a single language. Every entry still lists
// all language alternates, as Google requires for hreflang in sitemaps.
function entriesForLocale(siteUrl, locales, lang, { articles, categories, quizzes, quizCategories }) {
  const out = [];
  const add = (path, available, lastmod) => {
    if (!available.includes(lang)) return;
    const alternates = alternateLinks(siteUrl, path, available);
    const altXml = alternates
      .map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${xml(a.href)}"/>`)
      .join("\n");
    const lastmodTag = lastmod ? `\n    <lastmod>${new Date(lastmod).toISOString()}</lastmod>` : "";
    out.push(`  <url>
    <loc>${xml(`${siteUrl}${localePath(lang, path)}`)}</loc>${lastmodTag}
${altXml}
  </url>`);
  };
  add("", locales);
  add("/privacy", locales);
  add("/articles", locales);
  // Quizzes section: only when something is published.
  const liveQuizzes = quizzes.filter((q) => locales.some((l) => isLocaleComplete(q.content, l)));
  if (liveQuizzes.length) {
    add("/quizzes", locales);
    for (const c of quizCategories) {
      if (liveQuizzes.some((q) => q.categoryId === c.id)) add(`/quizzes/category/${c.slug}`, locales);
    }
  }
  for (const q of liveQuizzes) {
    const available = locales.filter((l) => isLocaleComplete(q.content, l));
    add(`/quiz/${q.slug}`, available, q.updatedAt || q.createdAt);
  }
  for (const c of categories) add(`/category/${c.slug}`, locales);
  for (const a of articles) {
    const available = locales.filter((l) => hasText(a.content, l));
    add(`/article/${a.slug}`, available, a.updatedAt || a.createdAt);
  }
  return out;
}

function langLastmod(lang, { articles, quizzes }) {
  const dates = [
    ...articles.filter((a) => hasText(a.content, lang)),
    ...quizzes.filter((q) => isLocaleComplete(q.content, lang)),
  ].map((x) => new Date(x.updatedAt || x.createdAt).getTime());
  return dates.length ? new Date(Math.max(...dates)).toISOString() : null;
}

function send(res, body) {
  res.set("Cache-Control", "public, max-age=600");
  res.type("application/xml").send(body);
}

// Sitemap index: one child sitemap per language.
sitemapRouter.get("/sitemap.xml", async (req, res) => {
  const { siteUrl, locales } = req.tenant;
  const data = await loadSiteData(req);
  const items = locales
    .map((l) => {
      const lm = langLastmod(l, data);
      return `  <sitemap>
    <loc>${xml(`${siteUrl}/sitemap-${l}.xml`)}</loc>${lm ? `\n    <lastmod>${lm}</lastmod>` : ""}
  </sitemap>`;
    })
    .join("\n");
  send(
    res,
    `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${items}
</sitemapindex>`
  );
});

sitemapRouter.get("/sitemap-:lang.xml", async (req, res) => {
  const { siteUrl, locales } = req.tenant;
  const lang = req.params.lang;
  if (!locales.includes(lang)) return res.status(404).type("text/plain").send("Not found");
  const data = await loadSiteData(req);
  const entries = entriesForLocale(siteUrl, locales, lang, data);
  send(
    res,
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join("\n")}
</urlset>`
  );
});
