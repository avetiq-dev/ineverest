<script setup>
import { computed } from "vue";
import { useRoute } from "vue-router";
import { privacyContent } from "../i18n";

const route = useRoute();
const locale = computed(() => route.params.locale);
const content = computed(() => privacyContent[locale.value] ?? privacyContent.hy);
</script>

<template>
  <div class="max-w-2xl mx-auto">
    <h1 class="text-2xl font-bold text-slate-900 mb-6">{{ content.title }}</h1>
    <div class="flex flex-col gap-4 text-slate-700 leading-relaxed">
      <p v-for="(paragraph, i) in content.body" :key="i">{{ paragraph }}</p>
    </div>
  </div>
</template>
