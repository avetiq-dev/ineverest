<script setup>
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { t } from "../i18n";
import { getArticles, getCategories } from "../lib/api";
import ArticleCard from "../components/ArticleCard.vue";
import AdSlot from "../components/AdSlot.vue";
import { useSeoMeta, SITE_URL } from "../lib/seo";

const route = useRoute();
const locale = computed(() => route.params.locale);
const articles = ref(null);
const categoriesById = ref({});

useSeoMeta({
  title: () => t(locale.value, "seo_home_title"),
  description: () => t(locale.value, "seo_home_description"),
  path: "",
  jsonLd: () => ({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: t(locale.value, "siteName"),
    url: `${SITE_URL}/${locale.value}`,
  }),
});

watch(
  locale,
  async (l) => {
    const [articleRows, categoryRows] = await Promise.all([getArticles(l), getCategories(l)]);
    categoriesById.value = Object.fromEntries((categoryRows || []).map((c) => [c.id, c]));
    articles.value = articleRows;
  },
  { immediate: true }
);
</script>

<template>
  <p v-if="articles && articles.length === 0" class="text-center text-slate-500 dark:text-slate-400 py-20">
    {{ t(locale, "no_articles") }}
  </p>
  <div v-else-if="articles" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
    <template v-for="(a, i) in articles" :key="a.id">
      <ArticleCard
        :locale="locale"
        :slug="a.slug"
        :title="a.title"
        :intro="a.intro"
        :category-name="categoriesById[a.categoryId]?.name ?? ''"
        :category-slug="categoriesById[a.categoryId]?.slug ?? ''"
        :created-at="a.createdAt"
        :cover-image="a.showImages ? a.cover : undefined"
        :show-image="a.showImages"
      />
      <div v-if="(i + 1) % 4 === 0" class="sm:col-span-2 lg:col-span-3">
        <AdSlot :locale="locale" />
      </div>
    </template>
  </div>
</template>
