import { t, privacyContent } from "../lib/i18n.js";
import { escapeHtml } from "./util.js";

export function renderPrivacy({ tenant, locale }) {
  const content = privacyContent[locale] ?? privacyContent.en ?? privacyContent[tenant.defaultLocale];
  const sections = (content.sections || [])
    .map(
      (section) => `
      <section>
        <h2 class="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">${escapeHtml(section.heading)}</h2>
        <div class="flex flex-col gap-3 text-slate-700 dark:text-slate-300 leading-relaxed">
          ${(section.body || []).map((p) => `<p>${escapeHtml(p)}</p>`).join("")}
        </div>
      </section>`
    )
    .join("");

  return {
    title: content.title,
    description: t(locale, "seo_privacy_description", tenant.defaultLocale),
    path: "/privacy",
    contentLocale: locale,
    bodyHtml: `
      <div class="max-w-2xl mx-auto">
        <h1 class="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">${escapeHtml(content.title)}</h1>
        <p class="text-sm text-slate-400 dark:text-slate-500 mb-6">${escapeHtml(content.updated)}</p>
        <p class="text-slate-700 dark:text-slate-300 leading-relaxed mb-8">${escapeHtml(content.intro)}</p>
        <div class="flex flex-col gap-8">${sections}</div>
      </div>`,
  };
}
