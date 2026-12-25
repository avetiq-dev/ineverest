<script setup>
import { computed, onMounted, ref } from "vue";
import { api } from "../lib/api.js";
import { adminHref } from "../lib/url.js";
import { authState } from "../lib/auth.js";
import { parseJson } from "../lib/content.js";
import PageHeader from "../components/PageHeader.vue";
import EmptyState from "../components/EmptyState.vue";

const quizzes = ref([]);
const categories = ref([]);
const loading = ref(true);
const error = ref("");

const categoryName = computed(() => {
  const map = {};
  for (const c of categories.value) {
    const tr = parseJson(c.translations, {});
    map[c.id] = tr.en?.name || Object.values(tr).find((v) => v?.name)?.name || c.slug;
  }
  return map;
});

async function load() {
  try {
    [quizzes.value, categories.value] = await Promise.all([api.getQuizzes(), api.getQuizCategories()]);
  } catch (e) {
    error.value = e.message || "Failed to load quizzes";
  } finally {
    loading.value = false;
  }
}
onMounted(load);

async function handleDelete(q) {
  if (!confirm(`Delete quiz "${q.title || q.slug}"? This cannot be undone.`)) return;
  try {
    await api.deleteQuiz(q.id);
    await load();
  } catch (e) {
    alert(e.message || "Failed to delete");
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader title="Quizzes" subtitle="Scored tests and personality quizzes shown in the Quizzes section of the site.">
      <a :href="adminHref('/quizzes/new')" class="bg-indigo-600 text-white rounded-md px-4 py-2 text-sm font-semibold hover:bg-indigo-700">+ New quiz</a>
    </PageHeader>

    <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
    <p v-if="loading" class="text-sm text-slate-500">Loading…</p>

    <div v-else class="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
      <EmptyState v-if="!quizzes.length" title="No quizzes yet" text="Create the first quiz. The Quizzes section appears on the site once one is published." />
      <div v-for="q in quizzes" :key="q.id" class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 p-4">
        <div class="min-w-0">
          <p class="font-semibold text-slate-800 break-words">{{ q.title || "(untitled)" }}</p>
          <p class="text-xs text-slate-500 break-all flex flex-wrap items-center gap-x-1.5 gap-y-1 mt-0.5">
            <span>/{{ q.slug }}</span>
            <span>·</span>
            <span class="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">{{ q.type === "scored" ? "Scored" : "Personality" }}</span>
            <span>·</span>
            <span>{{ q.questionCount }} questions</span>
            <span>·</span>
            <span>{{ q.categoryId ? categoryName[q.categoryId] : "No category" }}</span>
            <span>·</span>
            <span v-if="q.published" class="text-green-600">Published</span>
            <span v-else class="text-slate-400">Draft</span>
            <span>·</span>
            <span :class="q.completeLocales.length ? 'text-slate-500' : 'text-amber-600'">
              {{ q.completeLocales.length }}/{{ authState.locales.length }} languages ready
            </span>
          </p>
        </div>
        <div class="flex shrink-0 items-center gap-4">
          <a :href="adminHref(`/quizzes/${q.id}`)" class="text-sm text-indigo-600 hover:underline">Edit</a>
          <button @click="handleDelete(q)" class="text-sm text-red-600 hover:underline">Delete</button>
        </div>
      </div>
    </div>
  </div>
</template>
