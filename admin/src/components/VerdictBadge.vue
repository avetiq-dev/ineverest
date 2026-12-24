<script setup>
defineProps({ verdict: Object, small: Boolean });
// Static class map so Tailwind keeps every tone.
const TONES = {
  emerald: "bg-emerald-100 text-emerald-800",
  sky: "bg-sky-100 text-sky-800",
  amber: "bg-amber-100 text-amber-800",
  rose: "bg-rose-100 text-rose-800",
  indigo: "bg-indigo-100 text-indigo-800",
  slate: "bg-slate-100 text-slate-600",
};
</script>

<template>
  <span
    v-if="verdict"
    class="inline-flex items-center rounded-full font-semibold whitespace-nowrap"
    :class="[TONES[verdict.tone] || TONES.slate, small ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs']"
    :title="verdict.hint || ''"
  >
    {{ verdict.label }}
  </span>
</template>
