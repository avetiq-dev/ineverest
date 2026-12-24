import { t } from "../lib/i18n.js";
import { escapeHtml } from "./util.js";
import { renderArticleCard } from "./articleCard.js";
import { pickAd, renderInContentAd } from "./ads.js";

// Mirrors routes/public.js's toArticleSummary(), minus the showImages->cover
// nullability (already handled by the SQL below only selecting real columns).
function toSummary(row, locale, defaultLocale) {
  const content = row.content;
  const hasTitle = (l) => content[l]?.title?.trim();
  const candidates = [locale, "en", defaultLocale, ...Object.keys(content).filter((k) => k !== "images")];
  const found = candidates.find(hasTitle);
  const loc = found ? content[found] : content[defaultLocale] ?? {};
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

export async function renderHome({ db, tenant, locale, base, ip, country, adsAllowed, labels, categoriesById }) {
  const [articleRows] = await db.query(
    `SELECT a.* FROM Article a JOIN Category c ON c.id = a.categoryId WHERE a.published = 1 ORDER BY a.createdAt DESC`
  );
  const articles = articleRows.map((r) => toSummary(r, locale, tenant.defaultLocale));

  let bodyHtml;
  if (articles.length === 0) {
    bodyHtml = `<p class="text-center text-slate-500 dark:text-slate-400 py-20">${escapeHtml(t(locale, "no_articles", tenant.defaultLocale))}</p>`;
  } else {
    const cards = [];
    for (let i = 0; i < articles.length; i++) {
      const a = articles[i];
      const cat = categoriesById[a.categoryId] || { slug: "", name: "" };
      cards.push(renderArticleCard({ locale, tenant, article: a, categoryName: cat.name, categorySlug: cat.slug, base }));
      if ((i + 1) % 4 === 0) {
        if (!adsAllowed) continue;
        const ad = await pickAd(db, ip, "in_content", "banner_wide", country);
        cards.push(`<div class="sm:col-span-2 lg:col-span-3">${renderInContentAd(ad, locale, labels)}</div>`);
      }
    }
    bodyHtml = `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">${cards.join("")}</div>`;
  }

  return {
    title: t(locale, "seo_home_title", tenant.defaultLocale),
    description: t(locale, "seo_home_description", tenant.defaultLocale),
    path: "",
    contentLocale: locale,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: t(locale, "siteName", tenant.defaultLocale),
        url: `${tenant.siteUrl}/${locale}`,
        inLanguage: locale,
      },
      {
        "@context": "https://schema.org",
        "@type": "Organization",
        name: "InEverest",
        url: tenant.siteUrl,
        logo: `${tenant.siteUrl}/android-chrome-512x512.png`,
      },
    ],
    bodyHtml,
  };
}
