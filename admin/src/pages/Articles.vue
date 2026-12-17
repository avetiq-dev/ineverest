<script setup>
import { computed, onMounted, ref } from "vue";
import { api } from "../lib/api.js";
import { adminHref } from "../lib/url.js";
import { authState } from "../lib/auth.js";
import { parseJson } from "../lib/content.js";

const locale = authState.locales[0];
const articles = ref([]);
const categories = ref([]);

const categoryById = computed(() => {
  const map = {};
  for (const c of categories.value) map[c.id] = parseJson(c.translations, {});
  return map;
});

async function load() {
  const [articlesData, categoriesData] = await Promise.all([api.getArticles(), api.getCategories()]);
  articles.value = articlesData;
  categories.value = categoriesData;
}

onMounted(load);

function content(a) {
  return parseJson(a.content, {});
}

async function handleDelete(id) {
  if (!confirm("Delete this article?")) return;
  await api.deleteArticle(id);
  await load();
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <div class="flex items-center justify-between gap-3">
      <h1 class="text-2xl font-bold text-slate-900">Articles</h1>
      <a
        :href="adminHref('/articles/new')"
        class="bg-indigo-600 text-white rounded-md px-4 py-2 text-sm font-semibold hover:bg-indigo-700"
      >
        + New article
      </a>
    </div>

    <div class="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
      <div
        v-for="a in articles"
        :key="a.id"
        class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 p-4"
      >
        <div class="min-w-0">
          <p class="font-semibold text-slate-800 break-words">{{ content(a)[locale]?.title }}</p>
          <p class="text-xs text-slate-500 break-all">
            /{{ a.slug }} · {{ categoryById[a.categoryId]?.[locale]?.name }} ·
            <span v-if="a.published" class="text-green-600">Published</span>
            <span v-else class="text-slate-400">Draft</span>
          </p>
        </div>
        <div class="flex shrink-0 items-center gap-4">
          <a :href="adminHref(`/articles/${a.id}`)" class="text-sm text-indigo-600 hover:underline">
            Edit
          </a>
          <button @click="handleDelete(a.id)" class="text-sm text-red-600 hover:underline">Delete</button>
        </div>
      </div>
    </div>
  </div>
</template>
