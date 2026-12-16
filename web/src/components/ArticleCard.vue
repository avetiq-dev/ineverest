<script setup>
import { t } from "../i18n";
import ArticleImage from "./ArticleImage.vue";

const props = defineProps({
  locale: { type: String, required: true },
  slug: { type: String, required: true },
  title: { type: String, required: true },
  intro: { type: String, required: true },
  categoryName: { type: String, required: true },
  categorySlug: { type: String, required: true },
  createdAt: { type: [String, Date], required: true },
  coverImage: { type: String, default: undefined },
  showImage: { type: Boolean, default: true },
});

const createdAtDate = new Date(props.createdAt);
</script>

<template>
  <article
    class="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col"
  >
    <a v-if="showImage" :href="`/${locale}/article/${slug}`">
      <ArticleImage :src="coverImage" :alt="title" aspect="aspect-[16/10]" />
    </a>
    <div class="p-5 flex flex-col gap-2 flex-1">
      <a
        :href="`/${locale}/category/${categorySlug}`"
        class="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400 w-fit"
      >
        {{ categoryName }}
      </a>
      <a :href="`/${locale}/article/${slug}`">
        <h2 class="text-lg font-bold text-slate-900 dark:text-slate-100 hover:text-indigo-700 dark:hover:text-indigo-400 leading-snug">
          {{ title }}
        </h2>
      </a>
      <p class="text-sm text-slate-600 dark:text-slate-400 line-clamp-3 flex-1">{{ intro }}</p>
      <div class="flex items-center justify-between pt-2 text-xs text-slate-400 dark:text-slate-500">
        <span>{{ t(locale, "published_on") }} {{ createdAtDate.toLocaleDateString(locale) }}</span>
        <a :href="`/${locale}/article/${slug}`" class="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">
          {{ t(locale, "read_more") }} &rarr;
        </a>
      </div>
    </div>
  </article>
</template>
