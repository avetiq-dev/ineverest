// Labels for every locale any tenant might use (see server/src/tenants.js).
// Which ones actually render is driven by the current tenant's authState.locales.
export const localeLabels = {
  hy: "Հայերեն",
  ru: "Русский",
  en: "English",
  hi: "हिन्दी",
  uz: "O'zbekcha",
  uk: "Українська",
  ky: "Кыргызча",
  tg: "Тоҷикӣ",
  az: "Azərbaycan",
  ro: "Română",
  tr: "Türkçe",
  es: "Español",
  pt: "Português",
  id: "Bahasa Indonesia",
  bn: "বাংলা",
  th: "ไทย",
  km: "ភាសាខ្មែរ",
  si: "සිංහල",
  ur: "اردو",
  ms: "Bahasa Melayu",
  ko: "한국어",
  ja: "日本語",
  vi: "Tiếng Việt",
  ne: "नेपाली",
  ar: "العربية",
  zh: "中文 (繁體)",
};

// Mirrors COUNTRIES in server/src/lib/countryLocale.js — used to populate the
// Ad "Country" targeting select.
export const COUNTRIES = [
  { code: "UZ", name: "Uzbekistan" },
  { code: "UA", name: "Ukraine" },
  { code: "KG", name: "Kyrgyzstan" },
  { code: "TJ", name: "Tajikistan" },
  { code: "AZ", name: "Azerbaijan" },
  { code: "AM", name: "Armenia" },
  { code: "MD", name: "Moldova" },
  { code: "BY", name: "Belarus" },
  { code: "TR", name: "Turkey" },
  { code: "MX", name: "Mexico" },
  { code: "CL", name: "Chile" },
  { code: "AR", name: "Argentina" },
  { code: "VE", name: "Venezuela" },
  { code: "CO", name: "Colombia" },
  { code: "EC", name: "Ecuador" },
  { code: "CR", name: "Costa Rica" },
  { code: "BR", name: "Brazil" },
  { code: "PE", name: "Peru" },
  { code: "BO", name: "Bolivia" },
  { code: "GT", name: "Guatemala" },
  { code: "ID", name: "Indonesia" },
  { code: "BD", name: "Bangladesh" },
  { code: "TH", name: "Thailand" },
  { code: "KH", name: "Cambodia" },
  { code: "LK", name: "Sri Lanka" },
  { code: "PK", name: "Pakistan" },
  { code: "MY", name: "Malaysia" },
  { code: "PH", name: "Philippines" },
  { code: "KR", name: "South Korea" },
  { code: "JP", name: "Japan" },
  { code: "VN", name: "Vietnam" },
  { code: "CA", name: "Canada" },
  { code: "NP", name: "Nepal" },
  { code: "QA", name: "Qatar" },
  { code: "MO", name: "Macau" },
];

// Countries the ads can be whitelisted for (Settings -> Ad countries):
// every ad-targeting country plus Russia and India.
export const AD_COUNTRIES = [
  { code: "RU", name: "Russia" },
  { code: "IN", name: "India" },
  ...COUNTRIES,
];

// ISO alpha-2 code -> flag emoji (regional indicator symbols).
export function countryFlag(code) {
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 127397 + c.charCodeAt(0)));
}


export function emptyArticleImages() {
  return { cover: "", sections: ["", "", "", ""], items: [] };
}

export function emptyArticleContent(locales) {
  const empty = () => ({
    title: "",
    intro: "",
    sections: [
      { subtitle: "", text: "" },
      { subtitle: "", text: "" },
      { subtitle: "", text: "" },
      { subtitle: "", text: "" },
    ],
    items: [],
  });
  const content = { images: emptyArticleImages() };
  for (const l of locales) content[l] = empty();
  return content;
}

export function parseJson(raw, fallback) {
  if (raw == null) return fallback;
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

// --- Quizzes ---------------------------------------------------------------
// Mirrors server/src/lib/quiz.js. `structure` holds the language-neutral
// scoring data, every locale holds text only (same shape/indexes).

// Scored quizzes always have four result tiers, picked by the percentage of
// correct answers (same thresholds as TIER_PERCENTS on the server).
export const TIER_PERCENTS = [0, 40, 65, 95];
export const TIER_LABELS = ["Many mistakes (under 40%)", "About half (40–64%)", "Good (65–94%)", "Almost perfect (95%+)"];

export function emptyQuizContent(type, locales) {
  const questionCount = 1;
  const resultCount = type === "scored" ? TIER_PERCENTS.length : 2;
  const structure = {
    questions: [{ correct: type === "scored" ? 0 : null, options: [{ result: type === "scored" ? null : 0 }, { result: type === "scored" ? null : 1 }] }],
    results: Array.from({ length: resultCount }, (_, j) => ({ minPercent: type === "scored" ? TIER_PERCENTS[j] : null })),
  };
  const content = { images: { cover: "", questions: [""] }, structure, promo: { media: "", url: "" } };
  for (const l of locales) {
    content[l] = {
      title: "",
      intro: "",
      promoButton: "",
      questions: Array.from({ length: questionCount }, () => ({ text: "", explanation: "", options: [{ text: "" }, { text: "" }] })),
      results: Array.from({ length: resultCount }, () => ({ title: "", description: "", cta: "" })),
    };
  }
  return content;
}

// Pads locales missing from stored content (e.g. a language added later) so
// the editor can always bind to content[locale].
export function hydrateQuizContent(raw, type, locales) {
  const content = parseJson(raw, null) ?? emptyQuizContent(type, locales);
  const qs = content.structure.questions;
  content.promo = { media: content.promo?.media ?? "", url: content.promo?.url ?? "" };
  content.images = { cover: "", ...(content.images ?? {}) };
  content.images.questions = qs.map((_, i) => content.images.questions?.[i] ?? "");
  if (type === "scored") {
    // Older quizzes may have a different number of results: normalise to the four tiers.
    content.structure.results = TIER_PERCENTS.map((minPercent) => ({ minPercent }));
  }
  const rs = content.structure.results;
  for (const l of locales) {
    const c = (content[l] ??= { title: "", intro: "", questions: [], results: [] });
    c.title ??= "";
    c.intro ??= "";
    c.promoButton ??= "";
    c.questions = qs.map((q, i) => ({
      text: c.questions?.[i]?.text ?? "",
      explanation: c.questions?.[i]?.explanation ?? "",
      options: q.options.map((_, k) => ({ text: c.questions?.[i]?.options?.[k]?.text ?? "" })),
    }));
    c.results = rs.map((_, j) => ({ title: c.results?.[j]?.title ?? "", description: c.results?.[j]?.description ?? "", cta: c.results?.[j]?.cta ?? "" }));
  }
  return content;
}

// "complete" (publishable), "partial" (started), "empty".
export function quizLocaleStatus(content, l) {
  const c = content[l];
  if (!c) return "empty";
  const strings = [c.title, ...c.questions.flatMap((q) => [q.text, ...q.options.map((o) => o.text)]), ...c.results.map((r) => r.title)];
  const filled = strings.filter((s) => s?.trim()).length;
  if (filled === strings.length) return "complete";
  return filled === 0 && !c.intro?.trim() ? "empty" : "partial";
}
