<script setup>
import { computed } from "vue";
import { delta as calcDelta } from "../lib/format.js";

const props = defineProps({
  label: String,
  value: [String, Number],
  hint: String,
  current: Number, // raw numbers for the trend badge
  previous: Number,
  // When a higher number is bad (e.g. bot share) the colours flip.
  invert: Boolean,
  accent: { type: String, default: "slate" },
  to: String,
});

const d = computed(() => (props.current === undefined ? null : calcDelta(props.current, props.previous)));
const tone = computed(() => {
  if (!d.value || d.value.dir === "flat") return "text-slate-500 bg-slate-100";
  const good = props.invert ? d.value.dir === "down" : d.value.dir === "up";
  return good ? "text-emerald-700 bg-emerald-50" : "text-rose-700 bg-rose-50";
});
const ACCENTS = { slate: "bg-slate-300", indigo: "bg-indigo-500", emerald: "bg-emerald-500", amber: "bg-amber-500", sky: "bg-sky-500", rose: "bg-rose-500" };
</script>

<template>
  <component
    :is="to ? 'a' : 'div'"
    :href="to"
    class="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
    :class="to ? 'hover:border-slate-300 hover:shadow transition' : ''"
  >
    <span class="absolute inset-y-0 left-0 w-1" :class="ACCENTS[accent]"></span>
    <p class="text-xs font-medium uppercase tracking-wide text-slate-500">{{ label }}</p>
    <div class="mt-1.5 flex items-baseline gap-2 flex-wrap">
      <p class="text-2xl font-bold text-slate-900 tabular-nums">{{ value }}</p>
      <span v-if="d" class="text-xs font-semibold rounded-full px-1.5 py-0.5 tabular-nums" :class="tone" title="vs previous period">
        <template v-if="d.dir === 'up'">▲</template><template v-else-if="d.dir === 'down'">▼</template>
        {{ d.label }}
      </span>
    </div>
    <p v-if="hint" class="mt-1 text-xs text-slate-400">{{ hint }}</p>
  </component>
</template>
