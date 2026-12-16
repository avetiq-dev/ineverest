<script setup>
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { t } from "../i18n";
import { getArticles, getCategories } from "../lib/api";
import ArticleCard from "../components/ArticleCard.vue";
import AdSlot from "../components/AdSlot.vue";
import { useSeoMeta } from "../lib/seo";

const route = useRoute();
const locale = computed(() => route.params.locale);
const slug = computed(() => route.params.slug);
const articles = ref(null);
const categoryName = ref("");

watch(
  [locale, slug],
  async ([l, s]) => {
    const [articleRows, categoryRows] = await Promise.all([getArticles(l, s), getCategories(l)]);
    const category = (categoryRows || []).find((c) => c.slug === s);
    categoryName.value = category?.name ?? s;
    articles.value = articleRows;
  },
  { immediate: true }
);

useSeoMeta({
  title: () => categoryName.value,
  description: () => t(locale.value, "seo_category_description").replace("{category}", categoryName.value),
  path: () => `/category/${slug.value}`,
});
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-6">{{ categoryName }}</h1>
    <p v-if="articles && articles.length === 0" class="text-slate-500 dark:text-slate-400">{{ t(locale, "no_articles") }}</p>
    <div v-else-if="articles" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      <template v-for="(a, i) in articles" :key="a.id">
        <ArticleCard
          :locale="locale"
          :slug="a.slug"
          :title="a.title"
          :intro="a.intro"
          :category-name="categoryName"
          :category-slug="slug"
          :created-at="a.createdAt"
          :cover-image="a.showImages ? a.cover : undefined"
          :show-image="a.showImages"
        />
        <div v-if="(i + 1) % 4 === 0" class="sm:col-span-2 lg:col-span-3">
          <AdSlot :locale="locale" />
        </div>
      </template>
    </div>
  </div>
</template>
