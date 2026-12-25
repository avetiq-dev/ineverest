<script setup>
import { onMounted, reactive, ref } from "vue";
import { api } from "../lib/api.js";
import { authState } from "../lib/auth.js";
import { localeLabels, parseJson } from "../lib/content.js";
import PageHeader from "../components/PageHeader.vue";

const locales = authState.locales;
const categories = ref([]);
const editingId = ref(null);
const slug = ref("");
const names = reactive(Object.fromEntries(locales.map((l) => [l, ""])));
const error = ref("");
const saving = ref(false);

async function load() {
  categories.value = await api.getQuizCategories();
}
onMounted(load);

function reset() {
  editingId.value = null;
  slug.value = "";
  for (const l of locales) names[l] = "";
  error.value = "";
}

function edit(c) {
  const tr = parseJson(c.translations, {});
  editingId.value = c.id;
  slug.value = c.slug;
  for (const l of locales) names[l] = tr[l]?.name ?? "";
  error.value = "";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function handleSubmit() {
  error.value = "";
  saving.value = true;
  const payload = { slug: slug.value.trim(), translations: Object.fromEntries(locales.map((l) => [l, { name: names[l] }])) };
  try {
    if (editingId.value) await api.updateQuizCategory(editingId.value, payload);
    else await api.createQuizCategory(payload);
    reset();
    await load();
  } catch (e) {
    error.value = e.message || "Failed to save category";
  } finally {
    saving.value = false;
  }
}

async function handleDelete(c) {
  const note = c.quizCount ? ` Its ${c.quizCount} quiz(zes) will stay, without a category.` : "";
  if (!confirm(`Delete this category?${note}`)) return;
  try {
    await api.deleteQuizCategory(c.id);
    if (editingId.value === c.id) reset();
    await load();
  } catch (e) {
    alert(e.message || "Failed to delete");
  }
}

function displayName(c) {
  const tr = parseJson(c.translations, {});
  return tr.en?.name || Object.values(tr).find((v) => v?.name)?.name || c.slug;
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader title="Quiz categories" subtitle="Separate from article categories. A name in one language is enough; others fall back to English." />

    <form @submit.prevent="handleSubmit" class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-4">
      <p class="text-sm font-semibold text-slate-700">{{ editingId ? "Edit category" : "New category" }}</p>
      <div class="flex flex-col gap-1 max-w-xs">
        <label class="text-xs font-medium text-slate-600">Slug (URL)</label>
        <input class="border border-slate-300 rounded-md px-2 py-1.5 text-sm" v-model="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="e.g. trivia" />
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        <div v-for="l in locales" :key="l" class="flex flex-col gap-1">
          <label class="text-xs font-medium text-slate-600">{{ localeLabels[l] ?? l }}</label>
          <input class="border border-slate-300 rounded-md px-2 py-1.5 text-sm" v-model="names[l]" />
        </div>
      </div>
      <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
      <div class="flex gap-2">
        <button type="submit" :disabled="saving" class="bg-indigo-600 text-white rounded-md px-4 py-2 text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50">
          {{ editingId ? "Save changes" : "Add category" }}
        </button>
        <button v-if="editingId" type="button" @click="reset" class="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700">Cancel</button>
      </div>
    </form>

    <div class="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
      <p v-if="!categories.length" class="p-6 text-sm text-slate-500 text-center">No quiz categories yet.</p>
      <div v-for="c in categories" :key="c.id" class="flex items-center justify-between gap-3 p-4">
        <div class="min-w-0">
          <p class="font-semibold text-slate-800">{{ displayName(c) }}</p>
          <p class="text-xs text-slate-500 break-all">/{{ c.slug }} · {{ c.quizCount }} quiz{{ c.quizCount === 1 ? "" : "zes" }}</p>
        </div>
        <div class="flex shrink-0 items-center gap-4">
          <button @click="edit(c)" class="text-sm text-indigo-600 hover:underline">Edit</button>
          <button @click="handleDelete(c)" class="text-sm text-red-600 hover:underline">Delete</button>
        </div>
      </div>
    </div>
  </div>
</template>
