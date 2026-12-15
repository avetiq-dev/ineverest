<script setup>
import { onMounted, ref } from "vue";
import { api } from "../lib/api.js";
import { formatYerevanDateTime } from "../lib/time.js";
import VisitsLineChart from "../components/charts/VisitsLineChart.vue";
import CountryBarChart from "../components/charts/CountryBarChart.vue";
import BrowserPieChart from "../components/charts/BrowserPieChart.vue";

const stats = ref({
  totalVisits: 0,
  uniqueVisitors: 0,
  byCountry: [],
  byBrowser: [],
  byDevice: [],
  recentVisits: [],
  visitsByDay: [],
});

onMounted(async () => {
  stats.value = await api.getStats();
});
</script>

<template>
  <div class="flex flex-col gap-6">
    <h1 class="text-2xl font-bold text-slate-900">Traffic Dashboard</h1>

    <div class="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
      <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
        <p class="text-[11px] sm:text-xs uppercase font-semibold text-slate-400">Total visits</p>
        <p class="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{{ stats.totalVisits }}</p>
      </div>
      <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
        <p class="text-[11px] sm:text-xs uppercase font-semibold text-slate-400">Unique visitors</p>
        <p class="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{{ stats.uniqueVisitors }}</p>
      </div>
      <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
        <p class="text-[11px] sm:text-xs uppercase font-semibold text-slate-400">Countries</p>
        <p class="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{{ stats.byCountry.length }}</p>
      </div>
      <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
        <p class="text-[11px] sm:text-xs uppercase font-semibold text-slate-400">Browsers</p>
        <p class="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{{ stats.byBrowser.length }}</p>
      </div>
    </div>

    <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
      <h2 class="font-semibold text-slate-800 mb-2">Visits (last 14 days)</h2>
      <VisitsLineChart :data="stats.visitsByDay" />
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
