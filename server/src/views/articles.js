import { t } from "../lib/i18n.js";
import { escapeHtml } from "./util.js";
import { toSummary } from "./articleCard.js";
import { renderArticleGrid } from "./articleGrid.js";
import { renderChips } from "./sectionNav.js";

// /articles - the Articles section index: every published article, with
// category chips on top.
export async function renderArticlesIndex({ db, tenant, locale, base, ip, country, adsAllowed, labels, categoriesById }) {
  const dl = tenant.defaultLocale;
  const [rows] = await db.query(
    `SELECT a.* FROM Article a JOIN Category c ON c.id = a.categoryId WHERE a.published = 1 ORDER BY a.createdAt DESC`
  );
  const articles = rows.map((r) => toSummary(r, locale, dl));
  const title = t(locale, "seo_articles_title", dl);

  const grid = articles.length
    ? await renderArticleGrid({ db, tenant, locale, base, ip, country, adsAllowed, labels, articles, categoryOf: (a) => categoriesById[a.categoryId] })
    : `<p class="text-center text-slate-500 dark:text-slate-400 py-20">${escapeHtml(t(locale, "no_articles", dl))}</p>`;

  return {
    title,
    description: t(locale, "seo_articles_description", dl),
    path: "/articles",
    contentLocale: locale,
    nav: "articles",
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: title,
        url: `${tenant.siteUrl}/${locale}/articles`,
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
          { "@type": "ListItem", position: 1, name: t(locale, "nav_home", dl), item: `${tenant.siteUrl}/${locale}` },
          { "@type": "ListItem", position: 2, name: t(locale, "nav_articles", dl) },
        ],
      },
    ],
    bodyHtml: `<h1 class="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-4">${escapeHtml(t(locale, "nav_articles", dl))}</h1>${renderChips({
      allHref: `${base}/articles`,
      allLabel: t(locale, "nav_articles", dl),
      items: Object.values(categoriesById).map((c) => ({ href: `${base}/category/${c.slug}`, name: c.name, slug: c.slug })),
    })}${grid}`,
  };
}
