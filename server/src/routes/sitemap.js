import { Router } from "express";

export const sitemapRouter = Router();

function urlEntry(loc, lastmod) {
  const lastmodTag = lastmod ? `    <lastmod>${new Date(lastmod).toISOString()}</lastmod>\n` : "";
  return `  <url>
    <loc>${loc}</loc>
${lastmodTag}  </url>`;
}

sitemapRouter.get("/sitemap.xml", async (req, res) => {
  const { siteUrl } = req.tenant;
  const [articles] = await req.db.query(
    "SELECT slug, createdAt FROM Article WHERE published = 1 ORDER BY createdAt DESC"
  );
  const [categories] = await req.db.query("SELECT slug FROM Category ORDER BY createdAt ASC");

  const entries = [];

  entries.push(urlEntry(siteUrl));
  entries.push(urlEntry(`${siteUrl}/privacy`));
  for (const c of categories) {
    entries.push(urlEntry(`${siteUrl}/category/${c.slug}`));
  }
  for (const a of articles) {
    entries.push(urlEntry(`${siteUrl}/article/${a.slug}`, a.createdAt));
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join("\n")}
</urlset>`;

  res.type("application/xml").send(xml);
});
