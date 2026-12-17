<script setup>
import { onMounted, reactive, ref } from "vue";
import { api } from "../lib/api.js";
import { authState } from "../lib/auth.js";
import { localeLabels, parseJson } from "../lib/content.js";

const locales = authState.locales;
const categories = ref([]);
const slug = ref("");
const names = reactive(Object.fromEntries(locales.map((l) => [l, ""])));
const error = ref("");

async function load() {
  categories.value = await api.getCategories();
}

onMounted(load);

async function handleCreate() {
  error.value = "";
  try {
    await api.createCategory({
      slug: slug.value,
      translations: Object.fromEntries(locales.map((l) => [l, { name: names[l] }])),
    });
    slug.value = "";
    for (const l of locales) names[l] = "";
    await load();
  } catch (e) {
    error.value = e.message || "Failed to create category";
  }
}

async function handleDelete(id) {
  if (!confirm("Delete this category?")) return;
  try {
    await api.deleteCategory(id);
    await load();
  } catch (e) {
    alert(e.message || "Failed to delete");
  }
}

function translations(c) {
  return parseJson(c.translations, {});
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <h1 class="text-2xl font-bold text-slate-900">Categories</h1>

    <form
      @submit.prevent="handleCreate"
      class="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 items-end"
    >
      <div class="flex flex-col gap-1">
        <label class="text-xs font-medium text-slate-600">Slug</label>
        <input class="border border-slate-300 rounded-md px-2 py-1.5 text-sm" v-model="slug" required />
      </div>
      <div v-for="l in locales" :key="l" class="flex flex-col gap-1">
        <label class="text-xs font-medium text-slate-600">Name ({{ localeLabels[l] ?? l }})</label>
        <input class="border border-slate-300 rounded-md px-2 py-1.5 text-sm" v-model="names[l]" required />
      </div>
      <button type="submit" class="bg-indigo-600 text-white rounded-md py-2 text-sm font-semibold hover:bg-indigo-700">
        Add category
      </button>
    </form>
    <p v-if="error" class="text-sm text-red-600">{{ error }}</p>

    <div class="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
      <div v-for="c in categories" :key="c.id" class="flex items-center justify-between gap-3 p-4">
        <div class="min-w-0">
          <p class="font-semibold text-slate-800">{{ translations(c)[locales[0]]?.name }}</p>
          <p class="text-xs text-slate-500 break-all">
            /{{ c.slug }} · {{ locales.slice(1).map((l) => translations(c)[l]?.name).join(" · ") }}
          </p>
        </div>
        <button @click="handleDelete(c.id)" class="shrink-0 text-sm text-red-600 hover:underline">Delete</button>
      </div>
    </div>
  </div>
</template>
