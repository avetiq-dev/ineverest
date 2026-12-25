<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { useRoute } from "vue-router";
import { api } from "../lib/api.js";
import { adminHref } from "../lib/url.js";
import { authState } from "../lib/auth.js";
import { emptyQuizContent, hydrateQuizContent, localeLabels, parseJson, quizLocaleStatus, TIER_LABELS } from "../lib/content.js";
import ArticleImage from "../components/ArticleImage.vue";

// Server-side limits live in server/src/lib/quiz.js (LIMITS).
const MAX_QUESTIONS = 50;
const MAX_OPTIONS = 8;
const MAX_RESULTS = 12;

const route = useRoute();
const quizId = computed(() => (route.name === "quiz-edit" ? route.params.id : null));
const locales = authState.locales;

const categories = ref([]);
const slug = ref("");
const type = ref("scored");
const categoryId = ref("");
const published = ref(false);
const content = reactive(emptyQuizContent("scored", locales));
const activeLocale = ref(locales[0]);
const error = ref("");
const saving = ref(false);
const uploadingKey = ref("");
const loading = ref(!!quizId.value);

const isScored = computed(() => type.value === "scored");
const current = computed(() => content[activeLocale.value]);
const structure = computed(() => content.structure);
const statuses = computed(() => Object.fromEntries(locales.map((l) => [l, quizLocaleStatus(content, l)])));
const completeCount = computed(() => locales.filter((l) => statuses.value[l] === "complete").length);

const statusDot = { complete: "bg-green-500", partial: "bg-amber-400", empty: "bg-slate-300" };
const statusText = { complete: "complete", partial: "incomplete", empty: "empty" };

function replaceContent(next) {
  for (const k of Object.keys(content)) delete content[k];
  Object.assign(content, next);
}

onMounted(async () => {
  categories.value = await api.getQuizCategories();
  if (quizId.value) {
    try {
      const q = await api.getQuiz(quizId.value);
      slug.value = q.slug;
      type.value = q.type;
      categoryId.value = q.categoryId ?? "";
      published.value = !!q.published;
      replaceContent(hydrateQuizContent(q.content, q.type, locales));
    } catch (e) {
      error.value = e.message || "Failed to load quiz";
    } finally {
      loading.value = false;
    }
  }
});

function categoryName(c) {
  const tr = parseJson(c.translations, {});
  return tr.en?.name || Object.values(tr).find((v) => v?.name)?.name || c.slug;
}

// Switching the type of a not-yet-saved quiz starts from a fresh structure
// (the two types have different scoring shapes); texts are cheap to retype.
function changeType(next) {
  if (next === type.value) return;
  const dirty = locales.some((l) => statuses.value[l] !== "empty");
  if (dirty && !confirm("Changing the quiz type resets all questions and results. Continue?")) return;
  type.value = next;
  const cover = content.images?.cover ?? "";
  const fresh = emptyQuizContent(next, locales);
  fresh.images.cover = cover;
  fresh.promo = { media: content.promo?.media ?? "", url: content.promo?.url ?? "" };
  replaceContent(fresh);
}

const isVideo = (p) => /\.(mp4|webm)$/i.test(p || "");

async function handlePromoUpload(e) {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  error.value = "";
  uploadingKey.value = "promo";
  try {
    const data = await api.uploadQuizMedia(file);
    content.promo.media = data.url;
  } catch (err) {
    error.value = err.message || "Failed to upload file";
  } finally {
    uploadingKey.value = "";
  }
}

// key: "cover" or a question index; onDone receives the uploaded path.
async function handleImageUpload(e, key, onDone) {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  error.value = "";
  uploadingKey.value = String(key);
  try {
    const data = await api.uploadArticleImage(file);
    onDone(data.imageUrl);
  } catch (err) {
    error.value = err.message || "Failed to upload image";
  } finally {
    uploadingKey.value = "";
  }
}

// --- questions -------------------------------------------------------------
function addQuestion() {
  if (structure.value.questions.length >= MAX_QUESTIONS) return;
  structure.value.questions.push({
    correct: isScored.value ? 0 : null,
    options: [0, 1].map((k) => ({ result: isScored.value ? null : Math.min(k, structure.value.results.length - 1) })),
  });
  content.images.questions.push("");
  for (const l of locales) {
    content[l].questions.push({ text: "", explanation: "", options: [{ text: "" }, { text: "" }] });
  }
}

function removeQuestion(i) {
  if (structure.value.questions.length <= 1) return;
  if (!confirm(`Remove question ${i + 1} in all languages?`)) return;
  structure.value.questions.splice(i, 1);
  content.images.questions.splice(i, 1);
  for (const l of locales) content[l].questions.splice(i, 1);
}

function moveQuestion(i, dir) {
  const j = i + dir;
  const qs = structure.value.questions;
  if (j < 0 || j >= qs.length) return;
  [qs[i], qs[j]] = [qs[j], qs[i]];
  const imgs = content.images.questions;
  [imgs[i], imgs[j]] = [imgs[j], imgs[i]];
  for (const l of locales) {
    const arr = content[l].questions;
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function addOption(i) {
  const q = structure.value.questions[i];
  if (q.options.length >= MAX_OPTIONS) return;
  q.options.push({ result: isScored.value ? null : 0 });
  for (const l of locales) content[l].questions[i].options.push({ text: "" });
}

function removeOption(i, k) {
  const q = structure.value.questions[i];
  if (q.options.length <= 2) return;
  q.options.splice(k, 1);
  if (isScored.value) {
    if (q.correct === k) q.correct = 0;
    else if (q.correct > k) q.correct -= 1;
  }
  for (const l of locales) content[l].questions[i].options.splice(k, 1);
}

// --- results ---------------------------------------------------------------
function addResult() {
  if (isScored.value || structure.value.results.length >= MAX_RESULTS) return;
  structure.value.results.push({ minPercent: null });
  for (const l of locales) content[l].results.push({ title: "", description: "", cta: "" });
}

function removeResult(j) {
  if (isScored.value || structure.value.results.length <= 2) return;
  if (!confirm(`Remove result ${j + 1} in all languages?`)) return;
  structure.value.results.splice(j, 1);
  for (const l of locales) content[l].results.splice(j, 1);
  if (!isScored.value) {
    // Answers that pointed at the removed result need a new target; later ones shift down.
    for (const q of structure.value.questions) {
      for (const o of q.options) {
        if (o.result === j) o.result = null;
        else if (o.result > j) o.result -= 1;
      }
    }
  }
}

const unmappedAnswers = computed(() =>
  isScored.value ? 0 : structure.value.questions.reduce((n, q) => n + q.options.filter((o) => o.result == null).length, 0),
);

async function handleSubmit() {
  error.value = "";
  if (unmappedAnswers.value) {
    error.value = `${unmappedAnswers.value} answer(s) have no result selected — choose one for each.`;
    return;
  }
  saving.value = true;
  const payload = {
    slug: slug.value.trim(),
    type: type.value,
    categoryId: categoryId.value === "" ? null : Number(categoryId.value),
    content: JSON.parse(JSON.stringify(content)),
    published: published.value,
  };
  try {
    if (quizId.value) await api.updateQuiz(quizId.value, payload);
    else await api.createQuiz(payload);
    window.location.href = adminHref("/quizzes");
  } catch (e) {
    error.value = e.message || "Failed to save quiz";
  } finally {
    saving.value = false;
  }
}

const inputCls = "border border-slate-300 rounded-md px-2 py-1.5 text-sm w-full";
</script>

<template>
  <div class="flex flex-col gap-6">
    <h1 class="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">{{ quizId ? "Edit Quiz" : "New Quiz" }}</h1>

    <p v-if="loading" class="text-sm text-slate-500">Loading…</p>
    <p v-else-if="error && quizId && !slug" class="text-sm text-red-600">{{ error }}</p>

    <form v-else @submit.prevent="handleSubmit" class="flex flex-col gap-6">
      <!-- Settings -->
      <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-slate-600">Slug (URL)</label>
          <input :class="inputCls" v-model="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="e.g. finance-iq-test" />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-slate-600">Type</label>
          <select :class="inputCls" :value="type" :disabled="!!quizId" @change="changeType($event.target.value)">
            <option value="scored">Scored (right/wrong)</option>
            <option value="personality">Personality (by answers)</option>
          </select>
          <p v-if="quizId" class="text-[11px] text-slate-400">Type can't be changed after creation.</p>
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-slate-600">Category</label>
          <select :class="inputCls" v-model="categoryId">
            <option value="">No category</option>
            <option v-for="c in categories" :key="c.id" :value="c.id">{{ categoryName(c) }}</option>
          </select>
        </div>
        <div class="flex flex-col justify-end gap-1">
          <div class="flex items-center gap-2">
            <input id="published" type="checkbox" v-model="published" />
            <label for="published" class="text-sm text-slate-700">Published</label>
          </div>
          <p class="text-[11px] text-slate-400">{{ completeCount }} of {{ locales.length }} languages complete</p>
        </div>
      </div>

      <!-- Cover -->
      <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-[2fr_1fr] gap-4 items-start">
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-slate-600">Cover image (shared by all languages)</label>
          <div class="flex items-center gap-2">
            <label class="shrink-0 text-xs font-semibold text-indigo-600 border border-indigo-200 rounded-md px-3 py-1.5 cursor-pointer hover:bg-indigo-50">
              {{ uploadingKey === "cover" ? "Uploading..." : content.images?.cover ? "Change file" : "Upload file" }}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml" class="hidden" :disabled="uploadingKey === 'cover'" @change="handleImageUpload($event, 'cover', (u) => (content.images.cover = u))" />
            </label>
            <span class="text-xs text-slate-500 truncate">{{ content.images?.cover || "No file selected" }}</span>
            <button v-if="content.images?.cover" type="button" class="text-xs text-red-600 hover:underline" @click="content.images.cover = ''">Remove</button>
          </div>
          <p class="text-xs text-slate-400 mt-1">Shown on quiz cards and as the social preview image. Wide images (16:10) work best.</p>
        </div>
        <ArticleImage :src="content.images?.cover" alt="Cover preview" aspect="aspect-[16/10]" />
      </div>

      <!-- Partner block of this quiz (result screen) -->
      <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-[2fr_1fr] gap-4 items-start">
        <div class="flex flex-col gap-3">
          <div>
            <h3 class="text-sm font-semibold text-slate-800">Partner block on the result screen</h3>
            <p class="text-xs text-slate-400 mt-1">Specific to this quiz (e.g. a betting partner for a football quiz). Shown under each result's call-to-action: the image or video is a link, followed by a button. Leave both empty to show no partner block.</p>
          </div>
          <div class="flex items-center gap-3">
            <label class="inline-flex cursor-pointer items-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              {{ uploadingKey === "promo" ? "Uploading..." : content.promo?.media ? "Change file" : "Upload image or video" }}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,video/mp4,video/webm" class="hidden" :disabled="uploadingKey === 'promo'" @change="handlePromoUpload" />
            </label>
            <button v-if="content.promo?.media" type="button" class="text-xs text-red-600 hover:underline" @click="content.promo.media = ''">Remove</button>
            <span class="text-xs text-slate-500 truncate">{{ content.promo?.media || "No file selected (image or .mp4/.webm video, max 30 MB)" }}</span>
          </div>
          <input :class="inputCls" v-model="content.promo.url" placeholder="Partner link, e.g. https://partner.com/?ref=123" maxlength="1024" />
          <div class="flex flex-col gap-1">
            <label class="text-xs font-medium text-slate-600">Button text ({{ localeLabels[activeLocale] ?? activeLocale }}, one per language, same for all results)</label>
            <input :class="inputCls" v-model="current.promoButton" placeholder="e.g. “Play now” (optional, default: “Learn more”)" maxlength="60" />
          </div>
        </div>
        <template v-if="content.promo?.media">
          <video v-if="isVideo(content.promo.media)" :src="content.promo.media" autoplay muted loop playsinline class="w-full rounded-lg bg-slate-900 object-contain"></video>
          <img v-else :src="content.promo.media" alt="Partner preview" class="w-full rounded-lg bg-slate-100 object-contain" />
        </template>
      </div>

      <!-- Language tabs -->
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="l in locales"
          :key="l"
          type="button"
          @click="activeLocale = l"
          :class="[
            'flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold',
            activeLocale === l ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
          ]"
          :title="`${localeLabels[l] ?? l}: ${statusText[statuses[l]]}`"
        >
          <span :class="['h-2 w-2 rounded-full', statusDot[statuses[l]]]"></span>
          {{ localeLabels[l] ?? l }}
        </button>
      </div>
      <p class="-mt-3 text-xs text-slate-500">
        <span class="inline-block h-2 w-2 rounded-full bg-green-500 align-middle"></span> complete (public) ·
        <span class="inline-block h-2 w-2 rounded-full bg-amber-400 align-middle"></span> incomplete (hidden on the site) ·
        <span class="inline-block h-2 w-2 rounded-full bg-slate-300 align-middle"></span> empty. Every title, question, answer and result title must be filled for a language to go live.
      </p>

      <!-- Texts for the active language -->
      <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-4">
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-slate-600">Title ({{ localeLabels[activeLocale] ?? activeLocale }})</label>
          <input :class="inputCls" v-model="current.title" maxlength="200" />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-slate-600">Intro (optional)</label>
          <textarea :class="inputCls" rows="2" v-model="current.intro" maxlength="1000"></textarea>
        </div>
      </div>

      <!-- Questions -->
      <div class="flex flex-col gap-4">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold text-slate-800">Questions ({{ structure.questions.length }})</h2>
          <button type="button" @click="addQuestion" :disabled="structure.questions.length >= MAX_QUESTIONS" class="text-sm font-semibold text-indigo-600 hover:underline disabled:opacity-40">+ Add question</button>
        </div>

        <div v-for="(q, i) in structure.questions" :key="i" class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-3">
          <div class="flex items-center justify-between gap-2">
            <p class="text-sm font-semibold text-slate-700">Question {{ i + 1 }}</p>
            <div class="flex items-center gap-3 text-xs">
              <button type="button" class="text-slate-500 hover:text-slate-800 disabled:opacity-30" :disabled="i === 0" @click="moveQuestion(i, -1)">↑ Up</button>
              <button type="button" class="text-slate-500 hover:text-slate-800 disabled:opacity-30" :disabled="i === structure.questions.length - 1" @click="moveQuestion(i, 1)">↓ Down</button>
              <button type="button" class="text-red-600 hover:underline disabled:opacity-30" :disabled="structure.questions.length <= 1" @click="removeQuestion(i)">Remove</button>
            </div>
          </div>

          <input :class="inputCls" v-model="current.questions[i].text" placeholder="Question text" maxlength="500" />

          <div class="grid grid-cols-1 sm:grid-cols-[1fr_8rem] gap-3 items-center">
            <div class="flex flex-col gap-1">
              <label class="text-xs font-medium text-slate-600">Question image (optional, shared by all languages)</label>
              <div class="flex items-center gap-2">
                <label class="shrink-0 text-xs font-semibold text-indigo-600 border border-indigo-200 rounded-md px-3 py-1.5 cursor-pointer hover:bg-indigo-50">
                  {{ uploadingKey === String(i) ? "Uploading..." : content.images.questions[i] ? "Change file" : "Upload file" }}
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml" class="hidden" :disabled="uploadingKey === String(i)" @change="handleImageUpload($event, i, (u) => (content.images.questions[i] = u))" />
                </label>
                <span class="text-xs text-slate-500 truncate">{{ content.images.questions[i] || "No file selected" }}</span>
                <button v-if="content.images.questions[i]" type="button" class="text-xs text-red-600 hover:underline" @click="content.images.questions[i] = ''">Remove</button>
              </div>
            </div>
            <ArticleImage :src="content.images.questions[i]" :alt="`Question ${i + 1} image`" aspect="aspect-[16/10]" />
          </div>

          <div class="flex flex-col gap-2">
            <p class="text-xs font-medium text-slate-600">
              {{ isScored ? "Answers — select the correct one" : "Answers — pick the result each answer votes for" }}
            </p>
            <div v-for="(o, k) in q.options" :key="k" class="flex flex-col sm:flex-row sm:items-center gap-2">
              <div class="flex items-center gap-2 flex-1 min-w-0">
                <input v-if="isScored" type="radio" :name="`correct-${i}`" :checked="q.correct === k" @change="q.correct = k" :title="'Correct answer'" class="shrink-0" />
                <span v-else class="shrink-0 w-4 text-xs text-slate-400 text-center">{{ k + 1 }}</span>
                <input :class="inputCls" v-model="current.questions[i].options[k].text" :placeholder="`Answer ${k + 1}`" maxlength="300" />
              </div>
              <div class="flex items-center gap-2 sm:w-64">
                <select v-if="!isScored" :class="[inputCls, o.result == null ? 'border-red-400' : '']" v-model.number="o.result">
                  <option :value="null" disabled>Choose result…</option>
                  <option v-for="(r, j) in structure.results" :key="j" :value="j">
                    {{ j + 1 }}. {{ current.results[j]?.title || "(untitled result)" }}
                  </option>
                </select>
                <button type="button" class="shrink-0 text-xs text-red-600 hover:underline disabled:opacity-30" :disabled="q.options.length <= 2" @click="removeOption(i, k)">Remove</button>
              </div>
            </div>
            <button type="button" class="self-start text-xs font-semibold text-indigo-600 hover:underline disabled:opacity-40" :disabled="q.options.length >= MAX_OPTIONS" @click="addOption(i)">+ Add answer</button>
          </div>

          <div v-if="isScored" class="flex flex-col gap-1">
            <label class="text-xs font-medium text-slate-600">Explanation shown after answering (optional)</label>
            <textarea :class="inputCls" rows="2" v-model="current.questions[i].explanation" maxlength="1000"></textarea>
          </div>
        </div>
      </div>

      <!-- Results -->
      <div class="flex flex-col gap-4">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold text-slate-800">Results ({{ structure.results.length }})</h2>
          <button v-if="!isScored" type="button" @click="addResult" :disabled="structure.results.length >= MAX_RESULTS" class="text-sm font-semibold text-indigo-600 hover:underline disabled:opacity-40">+ Add result</button>
        </div>
        <p class="-mt-2 text-xs text-slate-500">
          <template v-if="isScored">Four fixed tiers, chosen by the percentage of correct answers. Each tier has its own text and a call-to-action line shown above the ad.</template>
          <template v-else>The result with the most votes wins; ties go to the earlier result in this list. At least 2 results.</template>
        </p>

        <div v-for="(r, j) in structure.results" :key="j" class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-3">
          <div class="flex items-center justify-between gap-2">
            <p class="text-sm font-semibold text-slate-700">{{ isScored ? TIER_LABELS[j] : `Result ${j + 1}` }}</p>
            <button v-if="!isScored" type="button" class="text-xs text-red-600 hover:underline disabled:opacity-30" :disabled="structure.results.length <= 2" @click="removeResult(j)">Remove</button>
          </div>
          <input :class="inputCls" v-model="current.results[j].title" placeholder="Result title" maxlength="200" />
          <textarea :class="inputCls" rows="3" v-model="current.results[j].description" placeholder="Result description (optional)" maxlength="2000"></textarea>
          <input :class="inputCls" v-model="current.results[j].cta" placeholder="Call-to-action above the ad, e.g. “Your results are good — want to try earning real money?” (optional)" maxlength="300" />
        </div>
      </div>

      <p v-if="error" class="text-sm text-red-600 whitespace-pre-line">{{ error }}</p>

      <div class="flex gap-2">
        <button type="submit" :disabled="saving" class="bg-indigo-600 text-white rounded-md px-4 py-2 text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50">
          {{ saving ? "Saving…" : "Save quiz" }}
        </button>
        <a :href="adminHref('/quizzes')" class="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700">Cancel</a>
      </div>
    </form>
  </div>
</template>
