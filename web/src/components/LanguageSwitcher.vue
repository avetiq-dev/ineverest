<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import { locales } from "../i18n";

defineProps({
  locale: { type: String, required: true },
});

const labels = { hy: "ՀԱՅ", ru: "РУС", en: "ENG", kk: "ҚАЗ" };
const flags = { hy: "🇦🇲", ru: "🇷🇺", en: "🇬🇧", kk: "🇰🇿" };

const route = useRoute();
const open = ref(false);
const root = ref(null);

function switchTo(next) {
  const localePattern = new RegExp(`^/(${locales.join("|")})`);
  const rest = route.path.replace(localePattern, "") || "/";
  window.location.href = `/${next}${rest === "/" ? "" : rest}`;
}

function toggle() {
  open.value = !open.value;
}

function select(l) {
  open.value = false;
  switchTo(l);
}

function handleOutsideClick(event) {
  if (root.value && !root.value.contains(event.target)) open.value = false;
}

onMounted(() => document.addEventListener("click", handleOutsideClick));
onBeforeUnmount(() => document.removeEventListener("click", handleOutsideClick));
</script>

<template>
  <div class="relative" ref="root">
    <button
      type="button"
      @click="toggle"
      class="flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 bg-transparent border border-slate-300 dark:border-slate-600 rounded-md px-2 py-1 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
    >
      <span>{{ flags[locale] }}</span>
      <span>{{ labels[locale] }}</span>
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </button>
    <ul
      v-if="open"
      class="absolute right-0 mt-1 w-28 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-md shadow-lg py-1 z-50"
    >
      <li v-for="l in locales" :key="l">
        <button
          type="button"
          @click="select(l)"
          class="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-left hover:bg-slate-50 dark:hover:bg-slate-700"
          :class="l === locale ? 'font-semibold text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-300'"
        >
          <span>{{ flags[l] }}</span>
          <span>{{ labels[l] }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>
