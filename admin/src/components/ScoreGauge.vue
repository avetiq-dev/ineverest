<script setup>
import { computed } from "vue";

const props = defineProps({ value: Number, tone: String, size: { type: Number, default: 168 } });

const R = 70;
const C = 2 * Math.PI * R;
const COLORS = { emerald: "#10b981", sky: "#0ea5e9", amber: "#f59e0b", rose: "#f43f5e", slate: "#cbd5e1" };
const color = computed(() => COLORS[props.tone] || COLORS.slate);
const dash = computed(() => `${(Math.max(0, Math.min(100, props.value ?? 0)) / 100) * C} ${C}`);
</script>

<template>
  <div class="relative shrink-0" :style="{ width: size + 'px', height: size + 'px' }">
    <svg viewBox="0 0 180 180" class="-rotate-90" :width="size" :height="size">
      <circle cx="90" cy="90" :r="R" fill="none" stroke="#e2e8f0" stroke-width="14" />
      <circle
        cx="90"
        cy="90"
        :r="R"
        fill="none"
        :stroke="color"
        stroke-width="14"
        stroke-linecap="round"
        :stroke-dasharray="dash"
        style="transition: stroke-dasharray 0.6s ease"
      />
    </svg>
    <div class="absolute inset-0 flex flex-col items-center justify-center">
      <span class="font-bold text-slate-900 tabular-nums" :class="size < 120 ? 'text-2xl' : 'text-4xl'">{{ value ?? "—" }}</span>
      <span v-if="size >= 120" class="text-xs text-slate-500">out of 100</span>
    </div>
  </div>
</template>
