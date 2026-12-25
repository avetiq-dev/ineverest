import { escapeHtml } from "./util.js";

// Category chips shown on top of a section's list pages (Articles/Quizzes),
// next to the main navigation in the header. Plain links, no JS.
export function renderChips({ allHref, allLabel, items, activeSlug = null }) {
  if (!items.length) return "";
  const chip = (href, label, active) =>
    `<a href="${escapeHtml(href)}"${active ? ' aria-current="page"' : ""} class="shrink-0 px-3.5 py-1.5 rounded-full text-sm font-medium border transition-colors ${
      active
        ? "bg-indigo-600 border-indigo-600 text-white"
        : "border-slate-600 text-slate-300 hover:border-indigo-400 hover:text-white"
    }">${escapeHtml(label)}</a>`;
  return `<nav class="flex gap-2 overflow-x-auto pb-2 mb-6 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">${chip(allHref, allLabel, !activeSlug)}${items
    .map((c) => chip(c.href, c.name, c.slug === activeSlug))
    .join("")}</nav>`;
}

export function sectionHeading({ title, subtitle = "", viewAllHref = "", viewAllLabel = "", level = 1 }) {
  const tag = `h${level}`;
  const size = level === 1 ? "text-2xl" : "text-xl";
  return `<div class="flex items-end justify-between gap-4 mb-5">
    <div>
      <${tag} class="${size} font-bold text-slate-900 dark:text-slate-100">${escapeHtml(title)}</${tag}>
      ${subtitle ? `<p class="text-sm text-slate-500 dark:text-slate-400 mt-1">${escapeHtml(subtitle)}</p>` : ""}
    </div>
    ${viewAllHref ? `<a href="${escapeHtml(viewAllHref)}" class="shrink-0 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">${escapeHtml(viewAllLabel)} &rarr;</a>` : ""}
  </div>`;
}
