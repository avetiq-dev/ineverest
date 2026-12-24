import { t } from "../lib/i18n.js";
import { escapeHtml } from "./util.js";
import { renderArticleCard } from "./articleCard.js";
import { pickAd, renderInContentAd } from "./ads.js";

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

export async function renderCategory({ db, tenant, locale, base, ip, country, adsAllowed, labels, slug, categoriesById }) {
  const category = Object.values(categoriesById).find((c) => c.slug === slug);
  if (!category) {
    return {
      notFound: true,
      title: `404 — ${t(locale, "no_articles", tenant.defaultLocale)}`,
      description: t(locale, "no_articles", tenant.defaultLocale),
      path: `/category/${slug}`,
      noindex: true,
      bodyHtml: `<p class="text-center text-slate-500 dark:text-slate-400 py-20">${escapeHtml(t(locale, "no_articles", tenant.defaultLocale))}</p>`,
    };
  }
  const categoryName = category.name;

  const [articleRows] = await db.query(
    `SELECT a.* FROM Article a JOIN Category c ON c.id = a.categoryId WHERE a.published = 1 AND c.slug = ? ORDER BY a.createdAt DESC`,
    [slug]
  );
  const articles = articleRows.map((r) => toSummary(r, locale, tenant.defaultLocale));

  let bodyHtml;
  if (articles.length === 0) {
    bodyHtml = `<p class="text-slate-500 dark:text-slate-400">${escapeHtml(t(locale, "no_articles", tenant.defaultLocale))}</p>`;
  } else {
    const cards = [];
    for (let i = 0; i < articles.length; i++) {
      const a = articles[i];
      cards.push(renderArticleCard({ locale, tenant, article: a, categoryName, categorySlug: slug, base }));
      if ((i + 1) % 4 === 0) {
        if (!adsAllowed) continue;
        const ad = await pickAd(db, ip, "in_content", "banner_wide", country);
        cards.push(`<div class="sm:col-span-2 lg:col-span-3">${renderInContentAd(ad, locale, labels)}</div>`);
      }
    }
    bodyHtml = `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">${cards.join("")}</div>`;
  }

  return {
    title: categoryName,
    description: t(locale, "seo_category_description", tenant.defaultLocale).replace("{category}", categoryName),
    path: `/category/${slug}`,
    contentLocale: locale,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: categoryName,
        url: `${tenant.siteUrl}/${locale}/category/${slug}`,
        inLanguage: locale,
        isPartOf: { "@type": "WebSite", name: "InEverest", url: `${tenant.siteUrl}/${locale}` },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: articles.slice(0, 50).map((a, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${tenant.siteUrl}/${locale}/article/${a.slug}`,
            name: a.title,
          })),
        },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: t(locale, "nav_home", tenant.defaultLocale), item: `${tenant.siteUrl}/${locale}` },
          { "@type": "ListItem", position: 2, name: categoryName },
        ],
      },
    ],
    bodyHtml: `<h1 class="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-6">${escapeHtml(categoryName)}</h1>${bodyHtml}`,
  };
}
