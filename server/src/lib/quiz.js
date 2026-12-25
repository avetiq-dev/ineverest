// Quiz data model helpers shared by the admin API (validation/normalisation)
// and the public pages (locale picking, summaries).
//
// Quiz.content JSON:
//   images: { cover, questions: [path|""] }   <- shared by all languages
//   structure: {                          <- language-neutral scoring data
//     questions: [{ correct, options: [{ result }] }],
//     results:   [{ minScore }]
//   }
//   <locale>: {                           <- text only
//     title, intro,
//     questions: [{ text, explanation, options: [{ text }] }],
//     results:   [{ title, description }]
//   }
// `scored` quizzes use questions[].correct (index of the right option) and
// results[].minScore (a result applies from that score up); `personality`
// quizzes use options[].result (index of the result the option votes for).

export const QUIZ_TYPES = ["scored", "personality"];

export const LIMITS = {
  questions: 50,
  options: 8,
  results: 12,
  title: 200,
  intro: 2000,
  question: 500,
  option: 300,
  explanation: 1000,
  resultTitle: 200,
  resultDescription: 2000,
};

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

function fail(error) {
  return { error };
}

// Validates the language-neutral part and returns a clean copy.
function normalizeStructure(type, raw) {
  const qs = raw?.questions;
  const rs = raw?.results;
  if (!Array.isArray(qs) || qs.length < 1) return fail("A quiz needs at least one question");
  if (qs.length > LIMITS.questions) return fail(`A quiz can have at most ${LIMITS.questions} questions`);
  if (!Array.isArray(rs)) return fail("results are required");
  if (rs.length > LIMITS.results) return fail(`A quiz can have at most ${LIMITS.results} results`);

  if (type === "scored") {
    if (rs.length < 1) return fail("A scored quiz needs at least one result");
  } else if (rs.length < 2) {
    return fail("A personality quiz needs at least two results");
  }

  const questions = [];
  for (let i = 0; i < qs.length; i++) {
    const opts = qs[i]?.options;
    if (!Array.isArray(opts) || opts.length < 2) return fail(`Question ${i + 1}: needs at least 2 options`);
    if (opts.length > LIMITS.options) return fail(`Question ${i + 1}: at most ${LIMITS.options} options`);
    if (type === "scored") {
      if (!isInt(qs[i].correct, 0, opts.length - 1)) return fail(`Question ${i + 1}: mark the correct option`);
      questions.push({ correct: qs[i].correct, options: opts.map(() => ({ result: null })) });
    } else {
      const options = [];
      for (let k = 0; k < opts.length; k++) {
        if (!isInt(opts[k]?.result, 0, rs.length - 1)) return fail(`Question ${i + 1}, option ${k + 1}: choose a result`);
        options.push({ result: opts[k].result });
      }
      questions.push({ correct: null, options });
    }
  }

  const results = [];
  if (type === "scored") {
    const seen = new Set();
    for (let j = 0; j < rs.length; j++) {
      const min = rs[j]?.minScore;
      if (!isInt(min, 0, qs.length)) return fail(`Result ${j + 1}: "from score" must be between 0 and ${qs.length}`);
      if (seen.has(min)) return fail(`Result ${j + 1}: two results start at score ${min}`);
      seen.add(min);
      results.push({ minScore: min });
    }
    if (!seen.has(0)) return fail("One result must start at score 0, so every score has a result");
  } else {
    for (let j = 0; j < rs.length; j++) results.push({ minScore: null });
  }
  return { value: { questions, results } };
}

// Returns { value: cleanContent } or { error }. Text is trimmed/capped and
// every locale is padded/truncated to the structure's shape, so stored
// content is always internally consistent whatever the client sent.
export function normalizeQuizContent(type, content, locales) {
  if (!QUIZ_TYPES.includes(type)) return fail(`type must be one of: ${QUIZ_TYPES.join(", ")}`);
  if (!content || typeof content !== "object") return fail("content is required");
  const s = normalizeStructure(type, content.structure);
  if (s.error) return s;
  const structure = s.value;

  const img = (v) => (typeof v === "string" ? v.trim() : "");
  const out = {
    images: {
      cover: img(content.images?.cover),
      questions: structure.questions.map((_, i) => img(content.images?.questions?.[i])),
    },
    structure,
  };
  for (const l of locales) {
    const src = content[l] && typeof content[l] === "object" ? content[l] : {};
    out[l] = {
      title: text(src.title, LIMITS.title),
      intro: text(src.intro, LIMITS.intro),
      questions: structure.questions.map((q, i) => {
        const sq = src.questions?.[i] ?? {};
        return {
          text: text(sq.text, LIMITS.question),
          explanation: type === "scored" ? text(sq.explanation, LIMITS.explanation) : "",
          options: q.options.map((_, k) => ({ text: text(sq.options?.[k]?.text, LIMITS.option) })),
        };
      }),
      results: structure.results.map((_, j) => ({
        title: text(src.results?.[j]?.title, LIMITS.resultTitle),
        description: text(src.results?.[j]?.description, LIMITS.resultDescription),
      })),
    };
  }
  return { value: out };
}

// A language is publishable only when every visible string is filled in, so
// readers never see a half-translated quiz (or empty buttons).
export function isLocaleComplete(content, l) {
  const c = content?.[l];
  if (!c?.title?.trim()) return false;
  if (!Array.isArray(c.questions) || c.questions.length === 0 || !Array.isArray(c.results)) return false;
  for (const q of c.questions) {
    if (!q?.text?.trim()) return false;
    if (!Array.isArray(q.options) || q.options.some((o) => !o?.text?.trim())) return false;
  }
  return c.results.every((r) => r?.title?.trim());
}

export function completeLocales(content, tenantLocales) {
  return tenantLocales.filter((l) => isLocaleComplete(content, l));
}

// locale -> English -> tenant default -> any other complete language.
export function pickQuizLocale(content, locale, defaultLocale, tenantLocales) {
  const candidates = [locale, "en", defaultLocale, ...tenantLocales];
  return candidates.find((l) => isLocaleComplete(content, l)) ?? null;
}

export function quizSummary(row, locale, tenant) {
  const content = row.content;
  const loc = pickQuizLocale(content, locale, tenant.defaultLocale, tenant.locales);
  if (!loc) return null;
  return {
    id: row.id,
    slug: row.slug,
    categoryId: row.categoryId,
    type: row.type,
    title: content[loc].title,
    intro: content[loc].intro,
    cover: content.images?.cover || null,
    questionCount: content.structure?.questions?.length ?? 0,
    createdAt: row.createdAt,
  };
}
