import { Router } from "express";

export const sitemapRouter = Router();

function urlEntries(locales, loc, lastmod) {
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

sitemapRouter.get("/sitemap.xml", async (req, res) => {
  const { locales, siteUrl } = req.tenant;
  const [articles] = await req.db.query(
    "SELECT slug, createdAt FROM Article WHERE published = 1 ORDER BY createdAt DESC"
  );
  const [categories] = await req.db.query("SELECT slug FROM Category ORDER BY createdAt ASC");

  const entries = [];

  entries.push(urlEntries(locales, (l) => `${siteUrl}/${l}`));
  entries.push(urlEntries(locales, (l) => `${siteUrl}/${l}/privacy`));
  for (const c of categories) {
    entries.push(urlEntries(locales, (l) => `${siteUrl}/${l}/category/${c.slug}`));
  }
  for (const a of articles) {
    entries.push(urlEntries(locales, (l) => `${siteUrl}/${l}/article/${a.slug}`, a.createdAt));
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join("\n")}
</urlset>`;

  res.type("application/xml").send(xml);
});
