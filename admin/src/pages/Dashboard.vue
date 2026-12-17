<script setup>
import { computed, onMounted, ref } from "vue";
import { api } from "../lib/api.js";
import { formatYerevanDateTime } from "../lib/time.js";
import TrafficChart from "../components/charts/TrafficChart.vue";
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
  uniqueVisitsByDay: [],
  totalClicks: 0,
  uniqueClicks: 0,
  clicksByDay: [],
  uniqueClicksByDay: [],
  escapeOpened: 0,
  escapeDeclined: 0,
  escapeOpenedByDay: [],
  escapeDeclinedByDay: [],
  visitsByHour: [],
  uniqueVisitsByHour: [],
  clicksByHour: [],
  uniqueClicksByHour: [],
  escapeOpenedByHour: [],
  escapeDeclinedByHour: [],
});

const trafficPeriod = ref("day");

const ctr = computed(() => {
  if (!stats.value.uniqueVisitors) return "0%";
  return `${((stats.value.uniqueClicks / stats.value.uniqueVisitors) * 100).toFixed(1)}%`;
});

const escapeTotal = computed(() => stats.value.escapeOpened + stats.value.escapeDeclined);
const escapeOpenRate = computed(() => {
  if (!escapeTotal.value) return "—";
  return `${((stats.value.escapeOpened / escapeTotal.value) * 100).toFixed(1)}%`;
});

onMounted(async () => {
  stats.value = await api.getStats();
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

    <div v-if="escapeTotal > 0">
      <p class="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">Facebook/Instagram in-app clicks</p>
      <div class="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
        <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
          <p class="text-[11px] sm:text-xs uppercase font-semibold text-slate-400">Opened real browser</p>
          <p class="text-2xl sm:text-3xl font-bold text-emerald-700 mt-1">{{ stats.escapeOpened }}</p>
        </div>
        <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
          <p class="text-[11px] sm:text-xs uppercase font-semibold text-slate-400">Stayed in app</p>
          <p class="text-2xl sm:text-3xl font-bold text-amber-700 mt-1">{{ stats.escapeDeclined }}</p>
        </div>
        <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 col-span-2 md:col-span-1">
          <p class="text-[11px] sm:text-xs uppercase font-semibold text-slate-400">Escape success rate</p>
          <p class="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{{ escapeOpenRate }}</p>
        </div>
      </div>
    </div>

    <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
      <div class="flex items-center justify-between gap-3 mb-2">
        <h2 class="font-semibold text-slate-800">
          Traffic ({{ trafficPeriod === "hour" ? "last 24 hours" : "last 14 days" }})
        </h2>
        <div class="flex rounded-md border border-slate-300 overflow-hidden text-xs font-semibold shrink-0">
          <button
            type="button"
            @click="trafficPeriod = 'day'"
            class="px-3 py-1"
            :class="trafficPeriod === 'day' ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600'"
          >
            Daily
          </button>
          <button
            type="button"
            @click="trafficPeriod = 'hour'"
            class="px-3 py-1"
            :class="trafficPeriod === 'hour' ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600'"
          >
            Hourly
          </button>
        </div>
      </div>
      <TrafficChart
        v-if="trafficPeriod === 'day'"
        :visits-by-day="stats.visitsByDay"
        :unique-visits-by-day="stats.uniqueVisitsByDay"
        :clicks-by-day="stats.clicksByDay"
        :unique-clicks-by-day="stats.uniqueClicksByDay"
        :escape-opened-by-day="stats.escapeOpenedByDay"
        :escape-declined-by-day="stats.escapeDeclinedByDay"
      />
      <TrafficChart
        v-else
        granularity="hour"
        :visits-by-day="stats.visitsByHour"
        :unique-visits-by-day="stats.uniqueVisitsByHour"
        :clicks-by-day="stats.clicksByHour"
        :unique-clicks-by-day="stats.uniqueClicksByHour"
        :escape-opened-by-day="stats.escapeOpenedByHour"
        :escape-declined-by-day="stats.escapeDeclinedByHour"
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
