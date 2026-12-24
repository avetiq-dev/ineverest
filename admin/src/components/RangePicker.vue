<script setup>
import { PRESETS, range, setCustom, setPreset } from "../lib/range.js";

const emit = defineEmits(["change"]);

function pick(key) {
  setPreset(key);
  emit("change");
}
function onDate(which, e) {
  const v = e.target.value;
  if (!v) return;
  const from = which === "from" ? v : range.from;
  const to = which === "to" ? v : range.to;
  setCustom(from <= to ? from : to, from <= to ? to : from);
  emit("change");
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <div class="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 shadow-sm">
      <button
        v-for="p in PRESETS"
        :key="p.key"
        type="button"
        @click="pick(p.key)"
        class="px-2.5 py-1.5 text-xs sm:text-sm rounded-md transition-colors"
        :class="range.preset === p.key ? 'bg-slate-900 text-white font-medium' : 'text-slate-600 hover:bg-slate-100'"
      >
        {{ p.label }}
      </button>
    </div>
    <div class="inline-flex items-center gap-1 text-sm">
      <input
        type="date"
        :value="range.from"
        :max="range.to"
        @change="onDate('from', $event)"
        aria-label="From date"
        class="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm shadow-sm"
        :class="range.preset === 'custom' ? 'ring-2 ring-slate-900' : ''"
      />
      <span class="text-slate-400">–</span>
      <input
        type="date"
        :value="range.to"
        :min="range.from"
        @change="onDate('to', $event)"
        aria-label="To date"
        class="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm shadow-sm"
        :class="range.preset === 'custom' ? 'ring-2 ring-slate-900' : ''"
      />
    </div>
  </div>
</template>
