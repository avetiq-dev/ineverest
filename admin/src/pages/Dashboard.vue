<script setup>
import { computed, onMounted, ref } from "vue";
import { api } from "../lib/api.js";
import { adminHref } from "../lib/url.js";
import { formatYerevanDateTime } from "../lib/time.js";
import TrafficChart from "../components/charts/TrafficChart.vue";
import CountryBarChart from "../components/charts/CountryBarChart.vue";
import BrowserPieChart from "../components/charts/BrowserPieChart.vue";

const PLACEMENT_LABELS = {
  in_content: "In content",
  top_anchor: "Top anchor",
  bottom_anchor: "Bottom anchor",
  left_sidebar: "Left sidebar",
  right_sidebar: "Right sidebar",
  full_page: "Full page",
  rewarded: "Rewarded",
};

function placementLabel(p) {
  return PLACEMENT_LABELS[p] ?? p;
}

function hostOf(url) {
  if (!url) return "—";
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

const stats = ref({
  totalVisits: 0,
  uniqueVisitors: 0,
  byCountry: [],
  byBrowser: [],
  byDevice: [],
  recentVisits: [],
  visitsByDay: [],
  uniqueVisitsByDay: [],
  totalClicks: 0,
  uniqueClicks: 0,
  clicksByDay: [],
  uniqueClicksByDay: [],
});

const recentClicks = ref([]);

const ctr = computed(() => {
  if (!stats.value.uniqueVisitors) return "0%";
  return `${((stats.value.uniqueClicks / stats.value.uniqueVisitors) * 100).toFixed(1)}%`;
});

onMounted(async () => {
  stats.value = await api.getStats();
  const clicksPage = await api.getClicks(1);
  recentClicks.value = clicksPage.rows.slice(0, 8);
});
</script>

<template>
  <div class="flex flex-col gap-6">
    <h1 class="text-2xl font-bold text-slate-900">Traffic Dashboard</h1>

    <div>
      <p class="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">Visits</p>
      <div class="grid grid-cols-2 gap-3 sm:gap-4">
        <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
          <p class="text-[11px] sm:text-xs uppercase font-semibold text-slate-400">Total visits</p>
          <p class="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{{ stats.totalVisits }}</p>
        </div>
        <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
          <p class="text-[11px] sm:text-xs uppercase font-semibold text-slate-400">Unique visitors</p>
          <p class="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{{ stats.uniqueVisitors }}</p>
        </div>
      </div>
    </div>

    <div>
      <p class="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">Ad clicks</p>
      <div class="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
        <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
          <p class="text-[11px] sm:text-xs uppercase font-semibold text-slate-400">Total clicks</p>
          <p class="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{{ stats.totalClicks }}</p>
        </div>
        <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
          <p class="text-[11px] sm:text-xs uppercase font-semibold text-slate-400">Unique clicks</p>
          <p class="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{{ stats.uniqueClicks }}</p>
        </div>
        <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 col-span-2 md:col-span-1">
          <p class="text-[11px] sm:text-xs uppercase font-semibold text-slate-400">Click-through rate</p>
          <p class="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{{ ctr }}</p>
        </div>
      </div>
    </div>

    <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
      <h2 class="font-semibold text-slate-800 mb-2">Traffic (last 14 days)</h2>
      <TrafficChart
        :visits-by-day="stats.visitsByDay"
        :unique-visits-by-day="stats.uniqueVisitsByDay"
        :clicks-by-day="stats.clicksByDay"
        :unique-clicks-by-day="stats.uniqueClicksByDay"
      />
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
        <h2 class="font-semibold text-slate-800 mb-2">Visits by country</h2>
        <CountryBarChart :data="stats.byCountry" />
      </div>
      <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
        <h2 class="font-semibold text-slate-800 mb-2">Visits by browser</h2>
        <BrowserPieChart :data="stats.byBrowser" />
      </div>
    </div>

    <div class="bg-white rounded-xl border border-slate-200">
      <div class="flex items-center justify-between gap-3 p-4 sm:p-5 pb-3">
        <h2 class="font-semibold text-slate-800">Recent ad clicks</h2>
        <a :href="adminHref('/clicks')" class="text-sm text-indigo-600 hover:underline shrink-0">View all →</a>
      </div>
      <p v-if="recentClicks.length === 0" class="text-sm text-slate-400 px-4 sm:px-5 pb-5">No ad clicks yet</p>
      <template v-else>
        <ul class="md:hidden divide-y divide-slate-100">
          <li v-for="c in recentClicks" :key="c.id" class="flex items-start gap-3 px-4 py-3 text-sm">
            <div class="h-10 w-16 shrink-0 rounded-md overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
              <img v-if="c.imageUrl" :src="c.imageUrl" alt="" class="max-h-full max-w-full object-contain" />
              <span v-else class="text-[10px] text-slate-400">deleted</span>
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-slate-800 truncate">{{ hostOf(c.partnerUrl) }}</p>
              <p class="text-xs text-slate-500 truncate">{{ placementLabel(c.placement) }} · {{ c.path }}</p>
              <p class="text-[11px] text-slate-400">
                {{ formatYerevanDateTime(c.createdAt) }} · <span class="font-mono">{{ c.ip ?? "—" }}</span>
              </p>
            </div>
          </li>
        </ul>
        <div class="hidden md:block overflow-x-auto px-5 pb-5">
          <table class="w-full text-sm">
            <thead>
              <tr class="text-left text-slate-400 border-b border-slate-200">
                <th class="py-2 pr-4">Time (GMT+4)</th>
                <th class="py-2 pr-4">Ad</th>
                <th class="py-2 pr-4">Placement</th>
                <th class="py-2 pr-4">Locale</th>
                <th class="py-2 pr-4">From page</th>
                <th class="py-2 pr-4">IP</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in recentClicks" :key="c.id" class="border-b border-slate-100">
                <td class="py-2 pr-4 whitespace-nowrap">{{ formatYerevanDateTime(c.createdAt) }}</td>
                <td class="py-2 pr-4">
                  <div class="flex items-center gap-3">
                    <div class="h-10 w-16 shrink-0 rounded-md overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
                      <img v-if="c.imageUrl" :src="c.imageUrl" alt="" class="max-h-full max-w-full object-contain" />
                      <span v-else class="text-[10px] text-slate-400">deleted</span>
                    </div>
                    <span class="max-w-[240px] truncate text-slate-700" :title="c.partnerUrl ?? ''">
                      {{ hostOf(c.partnerUrl) }}
                    </span>
                  </div>
                </td>
                <td class="py-2 pr-4 whitespace-nowrap">{{ placementLabel(c.placement) }}</td>
                <td class="py-2 pr-4">{{ c.locale }}</td>
                <td class="py-2 pr-4 max-w-[200px] truncate">{{ c.path }}</td>
                <td class="py-2 pr-4 font-mono text-xs">{{ c.ip ?? "—" }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </div>

    <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 overflow-x-auto">
      <h2 class="font-semibold text-slate-800 mb-3">Recent visits</h2>
      <ul class="md:hidden divide-y divide-slate-100 -mx-4">
        <li v-for="v in stats.recentVisits" :key="v.id" class="px-4 py-2.5 text-sm">
          <div class="flex justify-between gap-3">
            <span class="truncate text-slate-800">{{ v.path }}</span>
            <span class="shrink-0 text-xs text-slate-500">{{ v.country }}</span>
          </div>
          <p class="text-xs text-slate-500">{{ v.deviceType }} · {{ v.browser }} · {{ v.os }}</p>
          <p class="text-[11px] text-slate-400">
            {{ formatYerevanDateTime(v.createdAt) }} · <span class="font-mono">{{ v.ip }}</span>
          </p>
        </li>
      </ul>
      <table class="hidden md:table w-full text-sm">
        <thead>
          <tr class="text-left text-slate-400 border-b border-slate-200">
            <th class="py-2 pr-4">Time (GMT+4)</th>
            <th class="py-2 pr-4">IP</th>
            <th class="py-2 pr-4">Country</th>
            <th class="py-2 pr-4">Browser</th>
            <th class="py-2 pr-4">OS</th>
            <th class="py-2 pr-4">Device</th>
            <th class="py-2 pr-4">Path</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="v in stats.recentVisits" :key="v.id" class="border-b border-slate-100">
            <td class="py-2 pr-4 whitespace-nowrap">{{ formatYerevanDateTime(v.createdAt) }}</td>
            <td class="py-2 pr-4 font-mono text-xs">{{ v.ip }}</td>
            <td class="py-2 pr-4">{{ v.country }}</td>
            <td class="py-2 pr-4">{{ v.browser }}</td>
            <td class="py-2 pr-4">{{ v.os }}</td>
            <td class="py-2 pr-4">{{ v.deviceType }}</td>
            <td class="py-2 pr-4 max-w-[200px] truncate">{{ v.path }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
