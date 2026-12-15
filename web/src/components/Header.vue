<script setup>
import { onMounted, onUnmounted, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import { t } from "../i18n";
import { getCategories } from "../lib/api";
import LanguageSwitcher from "./LanguageSwitcher.vue";
import MobileNav from "./MobileNav.vue";

const props = defineProps({
  locale: { type: String, required: true },
  topOffsetPx: { type: Number, default: 0 },
});

const navCategories = ref([]);
const offsetPx = ref(props.topOffsetPx);

watch(
  () => props.locale,
  async (locale) => {
    navCategories.value = (await getCategories(locale)) || [];
  },
  { immediate: true }
);

watch(
  () => props.topOffsetPx,
  (v) => {
    offsetPx.value = v;
  }
);

function handleDismiss() {
  offsetPx.value = 0;
}

onMounted(() => window.addEventListener("top-anchor-dismissed", handleDismiss));
onUnmounted(() => window.removeEventListener("top-anchor-dismissed", handleDismiss));
</script>

<template>
  <div v-if="offsetPx > 0" :style="{ height: `${offsetPx}px` }" aria-hidden="true" />
  <header class="sticky z-30 bg-white/90 backdrop-blur-md border-b border-slate-200" :style="{ top: `${offsetPx}px` }">
    <div class="h-[3px] bg-gradient-to-r from-indigo-600 via-violet-500 to-indigo-600" />
    <div class="max-w-6xl mx-auto px-4">
      <div class="flex items-center justify-between h-16 md:h-20 gap-4">
        <RouterLink :to="`/${locale}`" class="flex items-center shrink-0">
          <img src="/logo.png" :alt="t(locale, 'siteName')" class="h-9 md:h-16 w-auto" />
        </RouterLink>

        <nav class="hidden md:flex items-center gap-1 text-sm font-semibold text-slate-600">
          <RouterLink :to="`/${locale}`" class="px-3 py-2 rounded-md hover:text-indigo-700 hover:bg-indigo-50 transition-colors">
            {{ t(locale, "nav_home") }}
          </RouterLink>
          <RouterLink
            v-for="c in navCategories"
            :key="c.slug"
            :to="`/${locale}/category/${c.slug}`"
            class="px-3 py-2 rounded-md hover:text-indigo-700 hover:bg-indigo-50 transition-colors"
          >
            {{ c.name }}
          </RouterLink>
        </nav>

        <div class="flex items-center gap-3">
          <LanguageSwitcher :locale="locale" />
          <div class="h-5 w-px bg-slate-200 hidden md:block" />
          <MobileNav :locale="locale" :categories="navCategories" />
        </div>
      </div>
    </div>
  </header>
</template>
