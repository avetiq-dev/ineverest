import { Router } from "express";
import { alternateLinks, localePath } from "../lib/seo.js";

export const sitemapRouter = Router();

function xml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// One <url> per language version of a page, each listing every language
// version (including itself) as xhtml:link alternates.
function pageEntries(siteUrl, path, locales, lastmod) {
  const alternates = alternateLinks(siteUrl, path, locales);
  const altXml = alternates
    .map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${xml(a.href)}"/>`)
    .join("\n");
  const lastmodTag = lastmod ? `\n    <lastmod>${new Date(lastmod).toISOString()}</lastmod>` : "";
  return locales.map(
    (l) => `  <url>
    <loc>${xml(`${siteUrl}${localePath(l, path)}`)}</loc>${lastmodTag}
${altXml}
  </url>`
  );
}

function hasText(content, l) {
  return !!content?.[l]?.title?.trim();
}

sitemapRouter.get("/sitemap.xml", async (req, res) => {
  const { siteUrl, locales } = req.tenant;
  const [articles] = await req.db.query(
    "SELECT slug, content, createdAt, updatedAt FROM Article WHERE published = 1 ORDER BY createdAt DESC"
  );
  const [categories] = await req.db.query("SELECT slug FROM Category ORDER BY createdAt ASC");

  const entries = [];
  entries.push(...pageEntries(siteUrl, "", locales));
  entries.push(...pageEntries(siteUrl, "/privacy", locales));
  for (const c of categories) {
    entries.push(...pageEntries(siteUrl, `/category/${c.slug}`, locales));
  }
  for (const a of articles) {
    const available = locales.filter((l) => hasText(a.content, l));
    if (available.length === 0) continue;
    entries.push(...pageEntries(siteUrl, `/article/${a.slug}`, available, a.updatedAt || a.createdAt));
  }

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join("\n")}
</urlset>`;

  res.type("application/xml").send(body);
});
