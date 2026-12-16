<script setup>
import { useRoute, useRouter } from "vue-router";
import { locales } from "../i18n";

defineProps({
  locale: { type: String, required: true },
});

const labels = { hy: "ՀԱՅ", ru: "РУС", en: "ENG" };

const route = useRoute();
const router = useRouter();

function switchTo(next) {
  const rest = route.path.replace(/^\/(hy|ru|en)/, "") || "/";
  router.push(`/${next}${rest === "/" ? "" : rest}`);
}

function handleChange(event) {
  switchTo(event.target.value);
}
</script>

<template>
  <select
    :value="locale"
    @change="handleChange"
    class="text-sm font-medium text-slate-600 dark:text-slate-300 bg-transparent border border-slate-300 dark:border-slate-600 rounded-md px-2 py-1 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500"
  >
    <option v-for="l in locales" :key="l" :value="l">{{ labels[l] }}</option>
  </select>
</template>
