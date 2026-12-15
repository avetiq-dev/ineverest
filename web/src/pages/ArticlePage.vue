<script setup>
import { computed, ref, watch } from "vue";
import { useRoute, RouterLink } from "vue-router";
import { t } from "../i18n";
import { getArticle } from "../lib/api";
import AdSlot from "../components/AdSlot.vue";
import ArticleImage from "../components/ArticleImage.vue";
import ShareBar from "../components/ShareBar.vue";
import { useSeoMeta, SITE_URL, truncate } from "../lib/seo";

const route = useRoute();
const locale = computed(() => route.params.locale);
const slug = computed(() => route.params.slug);
const article = ref(null);
const notFound = ref(false);

watch(
  [locale, slug],
  async ([l, s]) => {
    notFound.value = false;
    article.value = null;
    const data = await getArticle(s, l);
    if (!data) notFound.value = true;
    else article.value = data;
  },
  { immediate: true }
);

const createdAtDate = computed(() => (article.value ? new Date(article.value.createdAt) : null));

useSeoMeta({
  title: () => article.value?.title ?? "",
  description: () => truncate(article.value?.intro),
  path: () => `/article/${slug.value}`,
  image: () => (article.value?.showImages ? article.value?.images?.cover : null),
  type: "article",
  noindex: () => notFound.value,
  jsonLd: () =>
    article.value
      ? {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: article.value.title,
          description: article.value.intro,
          image:
            article.value.showImages && article.value.images?.cover
              ? [`${SITE_URL}${article.value.images.cover}`]
              : undefined,
          datePublished: article.value.createdAt,
          mainEntityOfPage: `${SITE_URL}/${locale.value}/article/${slug.value}`,
          author: { "@type": "Organization", name: "InEverest" },
          publisher: { "@type": "Organization", name: "InEverest" },
        }
      : null,
});
</script>

<template>
  <p v-if="notFound" class="text-center text-slate-500 py-20">{{ t(locale, "no_articles") }}</p>
  <article v-else-if="article" class="max-w-3xl mx-auto">
    <RouterLink
      :to="`/${locale}/category/${article.category.slug}`"
      class="text-xs font-semibold uppercase tracking-wide text-indigo-600"
    >
      {{ article.category.name }}
    </RouterLink>
    <h1 class="text-3xl font-extrabold text-slate-900 mt-2 mb-3 leading-tight">{{ article.title }}</h1>
    <p class="text-sm text-slate-400 mb-6">
      {{ t(locale, "published_on") }} {{ createdAtDate.toLocaleDateString(locale) }}
    </p>

    <div v-if="article.showImages" class="mb-8">
      <ArticleImage :src="article.images?.cover" :alt="article.title" />
    </div>

    <p class="text-lg text-slate-700 leading-relaxed mb-6">{{ article.intro }}</p>

    <ShareBar :locale="locale" :path="`/${locale}/article/${slug}`" :title="article.title" class="mb-8" />

    <AdSlot :locale="locale" />

    <div class="mt-8 flex flex-col gap-8">
      <template v-for="(section, i) in article.sections" :key="i">
        <section class="flex flex-col gap-4">
          <ArticleImage v-if="article.showImages" :src="article.images?.sections?.[i]" :alt="section.subtitle" />
          <div>
            <h2 class="text-xl font-bold text-slate-900 mb-2">{{ section.subtitle }}</h2>
            <p class="text-slate-700 leading-relaxed whitespace-pre-line">{{ section.text }}</p>
          </div>
        </section>
        <AdSlot v-if="i === 1" :locale="locale" />
      </template>
    </div>

    <div v-if="article.items && article.items.length > 0" class="mt-10">
      <h2 class="text-xl font-bold text-slate-900 mb-4">{{ t(locale, "gift_ideas") }}</h2>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <template v-for="(item, i) in article.items" :key="i">
          <div class="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
            <ArticleImage
              v-if="article.showImages"
              :src="article.images?.items?.[i]"
              :alt="item.name"
              aspect="aspect-[4/3]"
            />
            <div class="p-4 flex flex-col gap-1">
              <span class="text-xs font-semibold text-indigo-600">{{ i + 1 }}. {{ item.name }}</span>
              <p class="text-sm text-slate-600">{{ item.description }}</p>
            </div>
          </div>
          <div v-if="(i + 1) % 8 === 0" class="sm:col-span-2">
            <AdSlot :locale="locale" />
          </div>
        </template>
      </div>
    </div>

    <div class="mt-10">
      <AdSlot :locale="locale" />
    </div>

    <ShareBar :locale="locale" :path="`/${locale}/article/${slug}`" :title="article.title" class="mt-10" />

    <div class="mt-8">
      <RouterLink :to="`/${locale}`" class="text-indigo-600 font-medium hover:underline">
        &larr; {{ t(locale, "back_home") }}
      </RouterLink>
    </div>
  </article>
</template>
