import { t } from "../lib/i18n.js";
import { escapeHtml } from "./util.js";

function renderImageOrPlaceholder(src, alt, aspect = "aspect-[16/10]") {
  if (!src) {
    return `<div class="${aspect} w-full rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 flex flex-col items-center justify-center gap-1 text-slate-300 dark:text-slate-500">
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></svg>
      <span class="text-[11px] font-medium">No image yet</span>
    </div>`;
  }
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" class="${aspect} w-full rounded-lg object-cover" />`;
}

export function renderArticleCard({ locale, tenant, article, categoryName, categorySlug, base = "" }) {
  const createdAtDate = new Date(article.createdAt);
  const dateStr = createdAtDate.toLocaleDateString(locale);
  const imageBlock = article.showImages
    ? `<a href="${base}/article/${escapeHtml(article.slug)}">${renderImageOrPlaceholder(article.cover, article.title)}</a>`
    : "";
  return `
    <article class="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col">
      ${imageBlock}
      <div class="p-5 flex flex-col gap-2 flex-1">
        <a href="${base}/category/${escapeHtml(categorySlug)}" class="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400 w-fit">${escapeHtml(categoryName)}</a>
        <a href="${base}/article/${escapeHtml(article.slug)}">
          <h2 class="text-lg font-bold text-slate-900 dark:text-slate-100 hover:text-indigo-700 dark:hover:text-indigo-400 leading-snug">${escapeHtml(article.title)}</h2>
        </a>
        <p class="text-sm text-slate-600 dark:text-slate-400 line-clamp-3 flex-1">${escapeHtml(article.intro)}</p>
        <div class="flex items-center justify-between pt-2 text-xs text-slate-400 dark:text-slate-500">
          <span>${escapeHtml(t(locale, "published_on", tenant.defaultLocale))} ${escapeHtml(dateStr)}</span>
          <a href="${base}/article/${escapeHtml(article.slug)}" class="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">${escapeHtml(t(locale, "read_more", tenant.defaultLocale))} &rarr;</a>
        </div>
      </div>
    </article>`;
}

// Card-sized view of an Article row, with the text falling back through
// locale -> English -> tenant default -> any language that has a title.
export function toSummary(row, locale, defaultLocale) {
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
