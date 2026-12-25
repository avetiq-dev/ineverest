import { t } from "../lib/i18n.js";
import { escapeHtml } from "./util.js";
import { toSummary } from "./articleCard.js";
import { renderArticleGrid } from "./articleGrid.js";
import { renderChips } from "./sectionNav.js";

export async function renderCategory({ db, tenant, locale, base, ip, country, adsAllowed, labels, slug, categoriesById }) {
  const category = Object.values(categoriesById).find((c) => c.slug === slug);
  if (!category) {
    return {
      notFound: true,
      title: `404 — ${t(locale, "no_articles", tenant.defaultLocale)}`,
      description: t(locale, "no_articles", tenant.defaultLocale),
      path: `/category/${slug}`,
      noindex: true,
      nav: "articles",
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
    bodyHtml = await renderArticleGrid({
      db, tenant, locale, base, ip, country, adsAllowed, labels, articles,
      categoryOf: () => ({ slug, name: categoryName }),
    });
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
    nav: "articles",
    bodyHtml: `<h1 class="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-4">${escapeHtml(categoryName)}</h1>${renderChips({
      allHref: `${base}/articles`,
      allLabel: t(locale, "nav_articles", tenant.defaultLocale),
      items: Object.values(categoriesById).map((c) => ({ href: `${base}/category/${c.slug}`, name: c.name, slug: c.slug })),
      activeSlug: slug,
    })}${bodyHtml}`,
  };
}
