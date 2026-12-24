<script setup>
import { num } from "../lib/format.js";
import VerdictBadge from "./VerdictBadge.vue";

// Comparable rows (source / country / device / language / page) with a verdict.
defineProps({
  rows: { type: Array, default: () => [] },
  label: { type: String, default: "Segment" },
  format: { type: Function, default: (n) => n },
  showEngagement: { type: Boolean, default: true },
});
const pct = (x, d = 0) => (x === null || x === undefined ? "—" : `${(x * 100).toFixed(d)}%`);
const sec = (s) => (s === null || s === undefined ? "—" : s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);
</script>

<template>
  <div class="overflow-x-auto">
    <table class="w-full text-sm">
      <thead>
        <tr class="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
          <th class="px-4 sm:px-5 py-2 font-medium">{{ label }}</th>
          <th class="px-2 py-2 font-medium text-right">Sessions</th>
          <th class="px-2 py-2 font-medium text-right hidden sm:table-cell">Share</th>
          <th v-if="showEngagement" class="px-2 py-2 font-medium text-right" title="Sessions where the visitor really read or browsed">Engaged</th>
          <th v-if="showEngagement" class="px-2 py-2 font-medium text-right hidden md:table-cell">Read time</th>
          <th class="px-2 py-2 font-medium text-right hidden md:table-cell">Pages</th>
          <th class="px-2 py-2 font-medium text-right" title="Sessions with an ad click">Ad CTR</th>
          <th class="px-4 sm:px-5 py-2 font-medium text-right">Verdict</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in rows" :key="r.name" class="border-b border-slate-100 last:border-0">
          <td class="px-4 sm:px-5 py-2.5 font-medium text-slate-800 max-w-[16rem] truncate" :title="r.name">{{ format(r.name) }}</td>
          <td class="px-2 py-2.5 text-right tabular-nums">{{ num(r.sessions) }}</td>
          <td class="px-2 py-2.5 text-right tabular-nums text-slate-500 hidden sm:table-cell">{{ pct(r.share) }}</td>
          <td v-if="showEngagement" class="px-2 py-2.5 text-right tabular-nums">{{ pct(r.engagementRate) }}</td>
          <td v-if="showEngagement" class="px-2 py-2.5 text-right tabular-nums text-slate-600 hidden md:table-cell">{{ sec(r.avgReadSec) }}</td>
          <td class="px-2 py-2.5 text-right tabular-nums text-slate-600 hidden md:table-cell">{{ r.pagesPerSession }}</td>
          <td class="px-2 py-2.5 text-right tabular-nums">{{ pct(r.clickRate, 1) }}</td>
          <td class="px-4 sm:px-5 py-2.5 text-right"><VerdictBadge :verdict="r.verdict" small /></td>
        </tr>
        <tr v-if="!rows.length"><td colspan="8" class="px-5 py-6 text-center text-slate-400">No data</td></tr>
      </tbody>
    </table>
  </div>
</template>
