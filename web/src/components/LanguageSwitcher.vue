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
</script>

<template>
  <div class="flex items-center gap-1 text-sm">
    <button
      v-for="l in locales"
      :key="l"
      @click="switchTo(l)"
      :class="`px-2 py-1 rounded-md font-medium transition-colors ${
        l === locale ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-200'
      }`"
    >
      {{ labels[l] }}
    </button>
  </div>
</template>
