import { t } from "../lib/i18n.js";
import { escapeHtml, pickLocaleContent, pickLocaleKey, truncate } from "./util.js";
import { pickAd, renderInContentAd } from "./ads.js";
import { renderArticleCard } from "./articleCard.js";

function renderImageOrPlaceholder(src, alt, aspect = "aspect-video", priority = false) {
  if (!src) {
    return `<div class="${aspect} w-full rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 flex flex-col items-center justify-center gap-1 text-slate-300 dark:text-slate-500">
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></svg>
      <span class="text-[11px] font-medium">No image yet</span>
    </div>`;
  }
  // Hero image is the LCP element: load it first. Everything else is lazy.
  const loading = priority ? 'fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"';
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" ${loading} class="${aspect} w-full rounded-lg object-cover" />`;
}

export async function renderArticle({ db, tenant, locale, base, ip, country, adsAllowed, labels, slug }) {
  const [rows] = await db.query(
    `SELECT a.*, c.slug AS categorySlug, c.translations AS categoryTranslations
     FROM Article a JOIN Category c ON c.id = a.categoryId
     WHERE a.slug = ? AND a.published = 1 LIMIT 1`,
    [slug]
  );
  const row = rows[0];
  if (!row) {
    return {
      notFound: true,
      title: `404 — ${t(locale, "no_articles", tenant.defaultLocale)}`,
      description: t(locale, "no_articles", tenant.defaultLocale),
      path: `/article/${slug}`,
      noindex: true,
      nav: "articles",
      bodyHtml: `<p class="text-center text-slate-500 dark:text-slate-400 py-20">${escapeHtml(t(locale, "no_articles", tenant.defaultLocale))}</p>`,
    };
  }

  const content = row.content;
  const defaultLocale = tenant.defaultLocale;
  const loc = pickLocaleContent(content, locale, defaultLocale);
  // Language the text really is in (falls back when `locale` has no
  // translation), and every language this article has real text for.
  const contentLocale = pickLocaleKey(content, locale, defaultLocale) ?? defaultLocale;
  const availableLocales = tenant.locales.filter((l) => content[l]?.title?.trim());
  const categoryName =
    row.categoryTranslations[locale]?.name ?? row.categoryTranslations.en?.name ?? row.categoryTranslations[defaultLocale]?.name;
  const images = row.showImages ? content.images ?? null : null;
  const sections = loc.sections || [];
  const items = loc.items || [];
  const createdAtDate = new Date(row.createdAt);

  const parts = [];
  parts.push(`<a href="${base}/category/${escapeHtml(row.categorySlug)}" class="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">${escapeHtml(categoryName)}</a>`);
  parts.push(`<h1 class="text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-2 mb-3 leading-tight">${escapeHtml(loc.title)}</h1>`);
  parts.push(`<p class="text-sm text-slate-400 dark:text-slate-500 mb-6">${escapeHtml(t(locale, "published_on", defaultLocale))} ${escapeHtml(createdAtDate.toLocaleDateString(locale))}</p>`);
  if (row.showImages) parts.push(`<div class="mb-8">${renderImageOrPlaceholder(images?.cover, loc.title, "aspect-video", true)}</div>`);
  parts.push(`<p class="text-lg text-slate-700 dark:text-slate-300 leading-relaxed mb-6">${escapeHtml(loc.intro)}</p>`);

  if (adsAllowed) parts.push(await adBlock());

  const sectionBlocks = [];
  for (let i = 0; i < sections.length; i++) {
    const section = sections[i];
    sectionBlocks.push(`
      <section class="flex flex-col gap-4">
        ${row.showImages ? renderImageOrPlaceholder(images?.sections?.[i], section.subtitle) : ""}
        <div>
          <h2 class="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">${escapeHtml(section.subtitle)}</h2>
          <p class="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">${escapeHtml(section.text)}</p>
        </div>
      </section>`);
    if (i === 1 && adsAllowed) sectionBlocks.push(await adBlock());
  }
  parts.push(`<div class="mt-8 flex flex-col gap-8">${sectionBlocks.join("")}</div>`);

  if (items.length > 0) {
    const itemBlocks = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      itemBlocks.push(`
        <div class="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col">
          ${row.showImages ? renderImageOrPlaceholder(images?.items?.[i], item.name, "aspect-[4/3]") : ""}
          <div class="p-4 flex flex-col gap-1">
            <span class="text-xs font-semibold text-indigo-600 dark:text-indigo-400">${i + 1}. ${escapeHtml(item.name)}</span>
            <p class="text-sm text-slate-600 dark:text-slate-400">${escapeHtml(item.description)}</p>
          </div>
        </div>`);
      if ((i + 1) % 8 === 0 && adsAllowed) itemBlocks.push(`<div class="sm:col-span-2">${await adBlock()}</div>`);
    }
    parts.push(`
      <div class="mt-10">
        <h2 class="text-xl font-bold text-slate-900 dark:text-slate-100 mb-4">${escapeHtml(t(locale, "gift_ideas", defaultLocale))}</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">${itemBlocks.join("")}</div>
      </div>`);
  }

  if (adsAllowed) parts.push(`<div class="mt-10">${await adBlock()}</div>`);

  // Internal linking: more articles (same category first) help readers and
  // let crawlers reach every article through regular <a href> links.
  const [relatedRows] = await db.query(
    `SELECT a.*, c.slug AS categorySlug, c.translations AS categoryTranslations
     FROM Article a JOIN Category c ON c.id = a.categoryId
     WHERE a.published = 1 AND a.id <> ?
     ORDER BY (a.categoryId = ?) DESC, a.createdAt DESC LIMIT 6`,
    [row.id, row.categoryId]
  );
  const relatedCards = relatedRows
    .map((r) => {
      const rc = r.content;
      const rl = pickLocaleContent(rc, locale, defaultLocale);
      if (!rl?.title) return "";
      const catName = r.categoryTranslations[locale]?.name ?? r.categoryTranslations.en?.name ?? r.categoryTranslations[defaultLocale]?.name ?? "";
      return renderArticleCard({
        locale,
        tenant,
        article: { slug: r.slug, title: rl.title, intro: rl.intro, showImages: !!r.showImages, cover: r.showImages ? rc.images?.cover ?? null : null, createdAt: r.createdAt },
        categoryName: catName,
        categorySlug: r.categorySlug,
        base,
      });
    })
    .join("");
  if (relatedCards) {
    parts.push(`<aside class="mt-12"><h2 class="text-xl font-bold text-slate-900 dark:text-slate-100 mb-4"><a href="${base}/category/${escapeHtml(row.categorySlug)}" class="hover:underline">${escapeHtml(categoryName)}</a></h2><div class="grid grid-cols-1 sm:grid-cols-2 gap-6">${relatedCards}</div></aside>`);
  }
  parts.push(`<div class="mt-8"><a href="${base || "/"}" class="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">&larr; ${escapeHtml(t(locale, "back_home", defaultLocale))}</a></div>`);

  async function adBlock() {
    if (!adsAllowed) return "";
    const ad = await pickAd(db, ip, "in_content", "banner_wide", country);
    return renderInContentAd(ad, locale, labels);
  }

  return {
    title: loc.title,
    description: truncate(loc.intro),
    path: `/article/${slug}`,
    contentLocale,
    availableLocales,
    image: images?.cover ? images.cover : null,
    imageAlt: loc.title,
    publishedTime: row.createdAt,
    modifiedTime: row.updatedAt || row.createdAt,
    section: categoryName,
    nav: "articles",
    type: "article",
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: loc.title,
        description: loc.intro,
        inLanguage: contentLocale,
        image: images?.cover ? [images.cover.startsWith("http") ? images.cover : `${tenant.siteUrl}${images.cover}`] : undefined,
        datePublished: row.createdAt,
        dateModified: row.updatedAt || row.createdAt,
        mainEntityOfPage: `${tenant.siteUrl}/${contentLocale}/article/${slug}`,
        articleSection: categoryName,
        author: { "@type": "Organization", name: "InEverest" },
        publisher: { "@type": "Organization", name: "InEverest", logo: { "@type": "ImageObject", url: `${tenant.siteUrl}/android-chrome-512x512.png` } },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: t(locale, "nav_home", defaultLocale), item: `${tenant.siteUrl}/${contentLocale}` },
          { "@type": "ListItem", position: 2, name: categoryName, item: `${tenant.siteUrl}/${contentLocale}/category/${row.categorySlug}` },
          { "@type": "ListItem", position: 3, name: loc.title },
        ],
      },
    ],
    bodyHtml: `<article class="max-w-3xl mx-auto">${parts.join("")}</article>`,
  };
}
