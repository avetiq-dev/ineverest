<script setup>
import { ref } from "vue";
import { RouterLink } from "vue-router";
import { t } from "../i18n";

defineProps({
  locale: { type: String, required: true },
  categories: { type: Array, required: true },
});

const open = ref(false);
</script>

<template>
  <div class="md:hidden">
    <button
      aria-label="Menu"
      @click="open = !open"
      class="p-2 rounded-md text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M3 6h18M3 12h18M3 18h18" stroke-linecap="round" />
      </svg>
    </button>

    <div
      v-if="open"
      class="absolute left-0 right-0 top-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 shadow-md"
    >
      <nav class="flex flex-col p-4 gap-3 text-sm font-medium text-slate-700 dark:text-slate-300">
        <RouterLink :to="`/${locale}`" @click="open = false">{{ t(locale, "nav_home") }}</RouterLink>
        <RouterLink
          v-for="c in categories"
          :key="c.slug"
          :to="`/${locale}/category/${c.slug}`"
          @click="open = false"
        >
          {{ c.name }}
        </RouterLink>
        <RouterLink :to="`/${locale}/privacy`" @click="open = false">{{ t(locale, "nav_privacy") }}</RouterLink>
      </nav>
    </div>
  </div>
</template>
