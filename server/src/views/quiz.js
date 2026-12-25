import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { t } from "../lib/i18n.js";
import { escapeHtml, truncate } from "./util.js";
import { pickQuizLocale, completeLocales, mediaKind } from "../lib/quiz.js";

// Cache-bust /quiz.js (served with a 1h max-age) so a changed player script
// never runs against newer server-rendered markup.
function quizScriptVersion() {
  try {
    return Math.floor(statSync(fileURLToPath(new URL("../../public/quiz.js", import.meta.url))).mtimeMs);
  } catch {
    return 0;
  }
}

const CHOICE_CLASS =
  "w-full flex items-center gap-3 text-left px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:border-indigo-400 dark:hover:border-indigo-400 transition-colors";

// Round check indicator at the start of every answer; filled by quiz.js when selected.
const CHECK_MARK =
  '<span data-mark aria-hidden="true" class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-slate-400 dark:border-slate-500 text-white transition-colors"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="h-3 w-3 opacity-0"><path d="M4 10.5l4 4 8-9" /></svg></span>';

// Safe inside <script type="application/json">: neutralise "</script" and
// HTML comment openers.
function jsonForScript(obj) {
  return JSON.stringify(obj).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

export async function renderQuiz({ db, tenant, locale, base, ip, country, adsAllowed, labels, slug, quizCategoriesById }) {
  const dl = tenant.defaultLocale;
  const [rows] = await db.query("SELECT * FROM Quiz WHERE slug = ? AND published = 1 LIMIT 1", [slug]);
  const row = rows[0];
  const contentLocale = row ? pickQuizLocale(row.content, locale, dl, tenant.locales) : null;
  if (!row || !contentLocale) {
    return {
      notFound: true,
      title: `404 — ${t(locale, "no_quizzes", dl)}`,
      description: t(locale, "no_quizzes", dl),
      path: `/quiz/${slug}`,
      noindex: true,
      nav: "quizzes",
      bodyHtml: `<p class="text-center text-slate-500 dark:text-slate-400 py-20">${escapeHtml(t(locale, "no_quizzes", dl))}</p>`,
    };
  }

  const content = row.content;
  const loc = content[contentLocale];
  const structure = content.structure;
  const availableLocales = completeLocales(content, tenant.locales);
  const cover = content.images?.cover || null;
  const category = row.categoryId ? quizCategoriesById[row.categoryId] : null;
  const type = row.type;
  const total = structure.questions.length;
  // UI strings follow the page language the visitor sees (labels), while the
  // quiz text follows contentLocale (fallback when not translated).
  const ui = (k) => t(contentLocale, k, dl);

  // Partner block of THIS quiz (own uploaded image + link, set in the quiz
  // editor): shown on the result screen under the tier's CTA. Not an Ad row and
  // never an article ad, so it needs no ad-country/blacklist logic.
  const promo = content.promo?.media && content.promo?.url && mediaKind(content.promo.media) ? content.promo : null;
  const partnerHref = promo ? escapeHtml(promo.url) : "";
  const adHtml = promo
    ? `
      <div class="flex flex-col gap-1">
        <span class="self-start text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">${escapeHtml(labels.ad_placeholder)}</span>
        <a href="${partnerHref}" class="block" rel="sponsored noopener noreferrer" target="_blank">
          ${
            mediaKind(promo.media) === "video"
              ? `<video src="${escapeHtml(promo.media)}" autoplay muted loop playsinline preload="metadata" disablepictureinpicture class="w-full max-h-64 rounded-lg bg-slate-900 object-contain hover:opacity-90 transition-opacity"></video>`
              : `<img src="${escapeHtml(promo.media)}" alt="" loading="lazy" class="w-full aspect-[768/192] max-h-48 rounded-lg bg-slate-100 object-contain hover:opacity-90 transition-opacity" />`
          }
        </a>
      </div>`
    : "";

  const questions = loc.questions
    .map((q, i) => {
      const sq = structure.questions[i];
      const qImage = content.images?.questions?.[i] || "";
      const options = q.options
        .map(
          (o, k) => `<li><button type="button" role="radio" aria-checked="false" data-option data-index="${k}"${type === "personality" ? ` data-vote="${sq.options[k].result}"` : ""} class="${CHOICE_CLASS}">${CHECK_MARK}<span>${escapeHtml(o.text)}</span></button></li>`
        )
        .join("");
      return `
        <section data-question data-index="${i}"${type === "scored" ? ` data-correct="${sq.correct}"` : ""} class="${qImage ? "md:grid md:grid-cols-2 md:gap-6 md:items-center" : ""} [&[hidden]]:hidden"${i > 0 ? " hidden" : ""}>
          ${qImage ? `<img src="${escapeHtml(qImage)}" alt="" decoding="async"${i > 0 ? ' loading="lazy"' : ""} class="mb-3 md:mb-0 h-[22vh] md:h-auto md:max-h-[52vh] md:aspect-[4/3] w-full rounded-lg object-cover" />` : ""}
          <div>
            <h2 class="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 mb-3 leading-snug">${escapeHtml(q.text)}</h2>
            <ul role="radiogroup" aria-label="${escapeHtml(q.text)}" class="flex flex-col gap-2">${options}</ul>
            ${q.explanation ? `<p data-explanation hidden>${escapeHtml(q.explanation)}</p>` : ""}
          </div>
        </section>`;
    })
    .join("");

  const config = {
    type,
    total,
    hasAd: Boolean(promo),
    thresholds: structure.results.map((r) => r.minPercent),
    promoButton: loc.promoButton || "",
    results: loc.results.map((r) => ({ title: r.title, description: r.description, cta: r.cta })),
    labels: {
      questionOf: ui("quiz_question_of"),
      next: ui("quiz_next"),
      seeResult: ui("quiz_see_result"),
      correct: ui("quiz_correct"),
      wrong: ui("quiz_wrong"),
      score: ui("quiz_score"),
      restart: ui("quiz_restart"),
      resultLabel: ui("quiz_result_label"),
      answersTitle: ui("quiz_answers_title"),
      details: ui("quiz_details"),
      adButton: ui("quiz_ad_button"),
      close: ui("quiz_close"),
      copyLink: t(contentLocale, "share_copy_link", dl),
      copied: t(contentLocale, "share_copied", dl),
    },
  };

  const progressText = ui("quiz_question_of").replace("{n}", "1").replace("{total}", String(total));
  const btn = "inline-flex items-center justify-center rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors";

  const categoryLink = category
    ? `<a href="${base}/quizzes/category/${escapeHtml(category.slug)}" class="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">${escapeHtml(category.name)}</a>`
    : "";
  const countText = t(locale, "quiz_questions", dl).replace("{n}", String(total));

  // Start screen: theme + cover + Start. Hidden by quiz.js once started (the
  // h1 stays in the DOM for SEO).
  const startScreen = `
      <div data-start class="flex flex-col items-center text-center [&[hidden]]:hidden">
        ${cover ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(loc.title)}" fetchpriority="high" decoding="async" class="mb-4 aspect-video max-h-[34vh] w-full rounded-xl object-cover" />` : ""}
        ${categoryLink}
        <h1 class="mt-1 text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 leading-tight">${escapeHtml(loc.title)}</h1>
        ${loc.intro ? `<p class="mt-2 max-w-xl text-base text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">${escapeHtml(loc.intro)}</p>` : ""}
        <p class="mt-3 text-sm font-medium text-slate-500 dark:text-slate-400">${escapeHtml(countText)}</p>
        <button type="button" data-start-btn class="${btn} mt-4 px-10 py-3 text-base bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm">${escapeHtml(ui("quiz_start"))}</button>
      </div>`;

  const quizBlock = `
    <div data-quiz data-type="${type}" data-total="${total}" class="scroll-mt-20 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-4 sm:p-6">
      ${startScreen}
      <div data-stage hidden class="[&[hidden]]:hidden">
        <div data-progress>
          <div class="mb-2 flex items-baseline justify-between gap-3">
            <p class="truncate text-sm font-semibold text-slate-700 dark:text-slate-200">${escapeHtml(loc.title)}</p>
            <p data-progress-label class="shrink-0 text-sm font-medium text-slate-500 dark:text-slate-400">${escapeHtml(progressText)}</p>
          </div>
          <div class="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="0" data-progress-track>
            <div data-progress-bar class="h-full rounded-full bg-indigo-500 transition-all duration-300" style="width:${(100 / total).toFixed(2)}%"></div>
          </div>
        </div>
        <div class="mt-4" data-questions>${questions}</div>
        <div class="mt-3 flex justify-end [&[hidden]]:hidden">
          <button type="button" data-next disabled class="${btn} bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed">${escapeHtml(total === 1 ? ui("quiz_see_result") : ui("quiz_next"))}</button>
        </div>
      </div>
      <div data-result hidden tabindex="-1" class="outline-none text-center [&[hidden]]:hidden"></div>
      ${promo ? `<template data-ad-template>${adHtml}<a data-ad-button href="${partnerHref}" rel="sponsored noopener noreferrer" target="_blank" class="mt-3 inline-flex w-full sm:w-auto items-center justify-center rounded-lg bg-emerald-600 px-8 py-3 text-base font-bold text-white shadow-sm hover:bg-emerald-700 transition-colors"></a></template>` : ""}
    </div>
    <script type="application/json" data-quiz-config>${jsonForScript(config)}</script>
    <script src="/quiz.js?v=${quizScriptVersion()}" defer></script>`;

  const parts = [quizBlock];

  parts.push(`<div class="mt-8"><a href="${base}/quizzes" class="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">&larr; ${escapeHtml(t(locale, "nav_quizzes", dl))}</a></div>`);

  const pageUrl = `${tenant.siteUrl}/${contentLocale}/quiz/${slug}`;
  const crumbs = [
    { "@type": "ListItem", position: 1, name: t(locale, "nav_home", dl), item: `${tenant.siteUrl}/${contentLocale}` },
    { "@type": "ListItem", position: 2, name: t(locale, "nav_quizzes", dl), item: `${tenant.siteUrl}/${contentLocale}/quizzes` },
    ...(category
      ? [
          { "@type": "ListItem", position: 3, name: category.name, item: `${tenant.siteUrl}/${contentLocale}/quizzes/category/${category.slug}` },
          { "@type": "ListItem", position: 4, name: loc.title },
        ]
      : [{ "@type": "ListItem", position: 3, name: loc.title }]),
  ];

  return {
    title: loc.title,
    description: truncate(loc.intro || loc.title),
    path: `/quiz/${slug}`,
    contentLocale,
    availableLocales,
    image: cover,
    imageAlt: loc.title,
    nav: "quizzes",
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Quiz",
        name: loc.title,
        description: loc.intro || undefined,
        inLanguage: contentLocale,
        url: pageUrl,
        image: cover ? [cover.startsWith("http") ? cover : `${tenant.siteUrl}${cover}`] : undefined,
        datePublished: row.createdAt,
        dateModified: row.updatedAt || row.createdAt,
        about: category?.name,
        hasPart: loc.questions.map((q) => ({ "@type": "Question", name: q.text })),
        publisher: { "@type": "Organization", name: "InEverest", logo: { "@type": "ImageObject", url: `${tenant.siteUrl}/android-chrome-512x512.png` } },
      },
      { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs },
    ],
    bodyHtml: `<article class="max-w-4xl mx-auto">${parts.join("")}</article>`,
  };
}
