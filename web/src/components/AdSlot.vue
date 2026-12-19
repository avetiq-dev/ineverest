<script setup>
import { ref, watch } from "vue";
import { t } from "../i18n";
import { getAd } from "../lib/api";
import { adHref } from "../lib/adLink";
import InlineAdLink from "./ads/InlineAdLink.vue";

const props = defineProps({
  locale: { type: String, required: true },
});

const sizeClasses = "w-full aspect-[768/192] max-h-48";
const ad = ref(null);

watch(
  () => props.locale,
  async (locale) => {
    ad.value = await getAd("in_content", "banner_wide", locale);
  },
  { immediate: true }
);
</script>

<template>
  <InlineAdLink
    v-if="ad"
    :href="adHref(ad.id, locale)"
    :image-url="ad.imageUrl"
    :label="t(locale, 'ad_placeholder')"
    :img-class-name="`${sizeClasses} rounded-lg bg-slate-100 object-contain hover:opacity-90 transition-opacity`"
  />
  <div v-else class="flex flex-col gap-1">
    <span class="self-start text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
      {{ t(locale, "ad_placeholder") }}
    </span>
    <div
      :class="`${sizeClasses} flex flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 hover:border-slate-400 dark:hover:border-slate-500 transition-colors`"
    >
      <span class="text-[11px]">{{ t(locale, "ad_placeholder_sub") }}</span>
    </div>
  </div>
</template>
