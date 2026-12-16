<script setup>
import { computed } from "vue";
import { useRoute } from "vue-router";
import { privacyContent, t } from "../i18n";
import { useSeoMeta } from "../lib/seo";

const route = useRoute();
const locale = computed(() => route.params.locale);
const content = computed(() => privacyContent[locale.value] ?? privacyContent.hy);

useSeoMeta({
  title: () => content.value.title,
  description: () => t(locale.value, "seo_privacy_description"),
  path: "/privacy",
});
</script>

<template>
  <div class="max-w-2xl mx-auto">
    <h1 class="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">{{ content.title }}</h1>
    <p class="text-sm text-slate-400 dark:text-slate-500 mb-6">{{ content.updated }}</p>
    <p class="text-slate-700 dark:text-slate-300 leading-relaxed mb-8">{{ content.intro }}</p>
    <div class="flex flex-col gap-8">
      <section v-for="(section, i) in content.sections" :key="i">
        <h2 class="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">{{ section.heading }}</h2>
        <div class="flex flex-col gap-3 text-slate-700 dark:text-slate-300 leading-relaxed">
          <p v-for="(paragraph, j) in section.body" :key="j">{{ paragraph }}</p>
        </div>
      </section>
    </div>
  </div>
</template>
