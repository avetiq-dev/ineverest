import { Router } from "express";
import { pool } from "../db/pool.js";
import { locales } from "../lib/i18n.js";

export const sitemapRouter = Router();

const SITE_URL = "https://ineverest.net";

function urlEntries(loc, lastmod) {
  const alternates = locales
    .map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${loc(l)}" />`)
    .join("\n");
  const lastmodTag = lastmod ? `    <lastmod>${new Date(lastmod).toISOString()}</lastmod>\n` : "";
  return locales
    .map(
      (l) => `  <url>
    <loc>${loc(l)}</loc>
${alternates}
${lastmodTag}  </url>`
    )
    .join("\n");
}

sitemapRouter.get("/sitemap.xml", async (_req, res) => {
  const [articles] = await pool.query(
    "SELECT slug, createdAt FROM Article WHERE published = 1 ORDER BY createdAt DESC"
  );
  const [categories] = await pool.query("SELECT slug FROM Category ORDER BY createdAt ASC");

  const entries = [];

  entries.push(urlEntries((l) => `${SITE_URL}/${l}`));
  entries.push(urlEntries((l) => `${SITE_URL}/${l}/privacy`));
  for (const c of categories) {
    entries.push(urlEntries((l) => `${SITE_URL}/${l}/category/${c.slug}`));
  }
  for (const a of articles) {
    entries.push(urlEntries((l) => `${SITE_URL}/${l}/article/${a.slug}`, a.createdAt));
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join("\n")}
</urlset>`;

  res.type("application/xml").send(xml);
});
