<script setup>
defineProps({
  src: { type: String, default: undefined },
  alt: { type: String, required: true },
  aspect: { type: String, default: "aspect-video" },
});
</script>

<template>
  <div
    v-if="!src"
    :class="`${aspect} w-full rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 flex flex-col items-center justify-center gap-1 text-slate-300 dark:text-slate-500`"
  >
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="M21 15l-5-5L5 21" />
    </svg>
    <span class="text-[11px] font-medium">No image yet</span>
  </div>
  <img v-else :src="src" :alt="alt" :class="`${aspect} w-full rounded-lg object-cover`" />
</template>
