import { t } from "../lib/i18n.js";
import { escapeHtml } from "./util.js";
import { quizSummary } from "../lib/quiz.js";
import { renderQuizCard } from "./quizCard.js";
import { renderChips } from "./sectionNav.js";
import { pickAd, renderInContentAd } from "./ads.js";

export async function loadQuizSummaries(db, tenant, locale, { categoryId = null, excludeId = null, limit = null } = {}) {
  const where = ["published = 1"];
  const params = [];
  if (categoryId) { where.push("categoryId = ?"); params.push(categoryId); }
  if (excludeId) { where.push("id <> ?"); params.push(excludeId); }
  const [rows] = await db.query(`SELECT * FROM Quiz WHERE ${where.join(" AND ")} ORDER BY createdAt DESC${limit ? " LIMIT " + Number(limit) : ""}`, params);
  // Quizzes with no complete language yet are skipped (not publishable).
  return rows.map((r) => quizSummary(r, locale, tenant)).filter(Boolean);
}

export function quizGrid({ locale, tenant, base, quizzes, quizCategoriesById }) {
  return `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">${quizzes
    .map((q) => {
      const c = quizCategoriesById[q.categoryId];
      return renderQuizCard({ locale, tenant, quiz: q, categoryName: c?.name, categorySlug: c?.slug, base });
    })
    .join("")}</div>`;
}

function itemList(tenant, locale, quizzes) {
  return {
    "@type": "ItemList",
    itemListElement: quizzes.slice(0, 50).map((q, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${tenant.siteUrl}/${locale}/quiz/${q.slug}`,
      name: q.title,
    })),
  };
}

// /quizzes and /quizzes/category/<slug> - the Quizzes section.
export async function renderQuizzesIndex({ db, tenant, locale, base, ip, country, adsAllowed, labels, quizCategoriesById, categorySlug = null }) {
  const dl = tenant.defaultLocale;
  const category = categorySlug ? Object.values(quizCategoriesById).find((c) => c.slug === categorySlug) : null;
  const path = categorySlug ? `/quizzes/category/${categorySlug}` : "/quizzes";

  if (categorySlug && !category) {
    return {
      notFound: true,
      title: `404 — ${t(locale, "no_quizzes", dl)}`,
      description: t(locale, "no_quizzes", dl),
      path,
      noindex: true,
      nav: "quizzes",
      bodyHtml: `<p class="text-center text-slate-500 dark:text-slate-400 py-20">${escapeHtml(t(locale, "no_quizzes", dl))}</p>`,
    };
  }

  const quizzes = await loadQuizSummaries(db, tenant, locale, { categoryId: category ? Object.keys(quizCategoriesById).find((id) => quizCategoriesById[id] === category) : null });
  const heading = category ? category.name : t(locale, "nav_quizzes", dl);

  let grid;
  if (!quizzes.length) {
    grid = `<p class="text-slate-500 dark:text-slate-400 py-10">${escapeHtml(t(locale, "no_quizzes", dl))}</p>`;
  } else {
    // In-content ad after the first row of cards.
    grid = quizGrid({ locale, tenant, base, quizzes, quizCategoriesById });
    if (adsAllowed && quizzes.length > 3) {
      const ad = await pickAd(db, ip, "in_content", "banner_wide", country);
      grid += `<div class="mt-6">${renderInContentAd(ad, locale, labels)}</div>`;
    }
  }

  const title = category ? category.name : t(locale, "seo_quizzes_title", dl);
  const crumbs = [
    { "@type": "ListItem", position: 1, name: t(locale, "nav_home", dl), item: `${tenant.siteUrl}/${locale}` },
    category
      ? { "@type": "ListItem", position: 2, name: t(locale, "nav_quizzes", dl), item: `${tenant.siteUrl}/${locale}/quizzes` }
      : { "@type": "ListItem", position: 2, name: t(locale, "nav_quizzes", dl) },
    ...(category ? [{ "@type": "ListItem", position: 3, name: category.name }] : []),
  ];

  return {
    title,
    description: category ? t(locale, "seo_quiz_category_description", dl).replace("{category}", category.name) : t(locale, "seo_quizzes_description", dl),
    path,
    contentLocale: locale,
    nav: "quizzes",
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: title,
        url: `${tenant.siteUrl}/${locale}${path}`,
        inLanguage: locale,
        isPartOf: { "@type": "WebSite", name: "InEverest", url: `${tenant.siteUrl}/${locale}` },
        mainEntity: itemList(tenant, locale, quizzes),
      },
      { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs },
    ],
    bodyHtml: `<h1 class="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-4">${escapeHtml(heading)}</h1>${renderChips({
      allHref: `${base}/quizzes`,
      allLabel: t(locale, "nav_quizzes", dl),
      items: Object.values(quizCategoriesById).map((c) => ({ href: `${base}/quizzes/category/${c.slug}`, name: c.name, slug: c.slug })),
      activeSlug: categorySlug,
    })}${grid}`,
  };
}
