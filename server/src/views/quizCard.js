import { t } from "../lib/i18n.js";
import { escapeHtml } from "./util.js";

// Same card language as articles, with a "N questions" line instead of a date.
export function renderQuizCard({ locale, tenant, quiz, categoryName, categorySlug, base = "" }) {
  const href = `${base}/quiz/${escapeHtml(quiz.slug)}`;
  const image = quiz.cover
    ? `<a href="${href}" tabindex="-1" aria-hidden="true"><img src="${escapeHtml(quiz.cover)}" alt="" loading="lazy" decoding="async" class="aspect-[16/10] w-full object-cover" /></a>`
    : "";
  const category = categoryName
    ? `<a href="${base}/quizzes/category/${escapeHtml(categorySlug)}" class="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400 w-fit">${escapeHtml(categoryName)}</a>`
    : "";
  return `
    <article class="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col">
      ${image}
      <div class="p-5 flex flex-col gap-2 flex-1">
        ${category}
        <a href="${href}">
          <h2 class="text-lg font-bold text-slate-900 dark:text-slate-100 hover:text-indigo-700 dark:hover:text-indigo-400 leading-snug">${escapeHtml(quiz.title)}</h2>
        </a>
        ${quiz.intro ? `<p class="text-sm text-slate-600 dark:text-slate-400 line-clamp-3 flex-1">${escapeHtml(quiz.intro)}</p>` : `<div class="flex-1"></div>`}
        <div class="flex items-center justify-between pt-2 text-xs text-slate-400 dark:text-slate-500">
          <span>${escapeHtml(t(locale, "quiz_questions", tenant.defaultLocale).replace("{n}", String(quiz.questionCount)))}</span>
          <a href="${href}" class="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">${escapeHtml(t(locale, "quiz_play", tenant.defaultLocale))} &rarr;</a>
        </div>
      </div>
    </article>`;
}
