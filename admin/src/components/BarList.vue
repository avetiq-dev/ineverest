<script setup>
import { computed } from "vue";
import { num } from "../lib/format.js";

const props = defineProps({
  items: { type: Array, default: () => [] }, // [{ name, count, sub? }]
  color: { type: String, default: "bg-indigo-500" },
  limit: { type: Number, default: 8 },
  empty: { type: String, default: "No data for this period" },
});

const rows = computed(() => {
  const list = props.items.slice(0, props.limit);
  const total = props.items.reduce((a, b) => a + b.count, 0);
  const max = Math.max(1, ...list.map((i) => i.count));
  return list.map((i) => ({ ...i, width: (i.count / max) * 100, share: total ? (i.count / total) * 100 : 0 }));
});
</script>

<template>
  <p v-if="!rows.length" class="text-sm text-slate-400 py-6 text-center">{{ empty }}</p>
  <ul v-else class="space-y-2.5">
    <li v-for="r in rows" :key="r.name" class="text-sm">
      <div class="flex items-baseline justify-between gap-3">
        <span class="truncate text-slate-700" :title="r.name"><slot name="label" :item="r">{{ r.name }}</slot></span>
        <span class="shrink-0 tabular-nums text-slate-900 font-medium">
          {{ num(r.count) }} <span class="text-xs text-slate-400 font-normal w-10 inline-block text-right">{{ r.share.toFixed(r.share < 10 ? 1 : 0) }}%</span>
        </span>
      </div>
      <div class="mt-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
        <div class="h-full rounded-full" :class="color" :style="{ width: r.width + '%' }"></div>
      </div>
    </li>
  </ul>
</template>
