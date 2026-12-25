import { t } from "../lib/i18n.js";
import { escapeHtml } from "./util.js";
import { toSummary } from "./articleCard.js";
import { renderArticleGrid } from "./articleGrid.js";
import { sectionHeading } from "./sectionNav.js";
import { loadQuizSummaries, quizGrid } from "./quizzes.js";
import { pickAd, renderInContentAd } from "./ads.js";

const HOME_ITEMS = 6;

// Home = hub for the two main sections: latest articles and latest quizzes,
// each with a "View all" link to its section index.
export async function renderHome({ db, tenant, locale, base, ip, country, adsAllowed, labels, categoriesById, quizCategoriesById }) {
  const dl = tenant.defaultLocale;
  const [articleRows] = await db.query(
    `SELECT a.* FROM Article a JOIN Category c ON c.id = a.categoryId WHERE a.published = 1 ORDER BY a.createdAt DESC LIMIT ${HOME_ITEMS}`
  );
  const articles = articleRows.map((r) => toSummary(r, locale, dl));
  const quizzes = await loadQuizSummaries(db, tenant, locale, { limit: HOME_ITEMS });

  const sections = [];
  if (articles.length === 0 && quizzes.length === 0) {
    sections.push(`<p class="text-center text-slate-500 dark:text-slate-400 py-20">${escapeHtml(t(locale, "no_articles", dl))}</p>`);
  }
  if (articles.length) {
    const grid = await renderArticleGrid({ db, tenant, locale, base, ip, country, adsAllowed, labels, articles, categoryOf: (a) => categoriesById[a.categoryId], adEvery: 0 });
    sections.push(`<section>${sectionHeading({ title: t(locale, "latest_articles", dl), viewAllHref: `${base}/articles`, viewAllLabel: t(locale, "view_all", dl), level: 1 })}${grid}</section>`);
  }
  if (articles.length && adsAllowed) {
    const ad = await pickAd(db, ip, "in_content", "banner_wide", country);
    sections.push(`<div>${renderInContentAd(ad, locale, labels)}</div>`);
  }
  if (quizzes.length) {
    sections.push(`<section>${sectionHeading({ title: t(locale, "latest_quizzes", dl), viewAllHref: `${base}/quizzes`, viewAllLabel: t(locale, "view_all", dl), level: articles.length ? 2 : 1 })}${quizGrid({ locale, tenant, base, quizzes, quizCategoriesById })}</section>`);
  }
  const bodyHtml = `<div class="flex flex-col gap-12">${sections.join("")}</div>`;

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
    nav: "home",
    bodyHtml,
  };
}
