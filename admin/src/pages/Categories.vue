<script setup>
import { onMounted, ref } from "vue";
import { api } from "../lib/api.js";
import { parseJson } from "../lib/content.js";

const categories = ref([]);
const slug = ref("");
const nameHy = ref("");
const nameRu = ref("");
const nameEn = ref("");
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
      translations: { hy: { name: nameHy.value }, ru: { name: nameRu.value }, en: { name: nameEn.value } },
    });
    slug.value = "";
    nameHy.value = "";
    nameRu.value = "";
    nameEn.value = "";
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
      <div class="flex flex-col gap-1">
        <label class="text-xs font-medium text-slate-600">Name (HY)</label>
        <input class="border border-slate-300 rounded-md px-2 py-1.5 text-sm" v-model="nameHy" required />
      </div>
      <div class="flex flex-col gap-1">
        <label class="text-xs font-medium text-slate-600">Name (RU)</label>
        <input class="border border-slate-300 rounded-md px-2 py-1.5 text-sm" v-model="nameRu" required />
      </div>
      <div class="flex flex-col gap-1">
        <label class="text-xs font-medium text-slate-600">Name (EN)</label>
        <input class="border border-slate-300 rounded-md px-2 py-1.5 text-sm" v-model="nameEn" required />
      </div>
      <button type="submit" class="bg-indigo-600 text-white rounded-md py-2 text-sm font-semibold hover:bg-indigo-700">
        Add category
      </button>
    </form>
    <p v-if="error" class="text-sm text-red-600">{{ error }}</p>

    <div class="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
      <div v-for="c in categories" :key="c.id" class="flex items-center justify-between gap-3 p-4">
        <div class="min-w-0">
          <p class="font-semibold text-slate-800">{{ translations(c).hy?.name }}</p>
          <p class="text-xs text-slate-500 break-all">
            /{{ c.slug }} · {{ translations(c).ru?.name }} · {{ translations(c).en?.name }}
          </p>
        </div>
        <button @click="handleDelete(c.id)" class="shrink-0 text-sm text-red-600 hover:underline">Delete</button>
      </div>
    </div>
  </div>
</template>
