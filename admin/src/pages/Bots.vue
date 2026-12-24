<script setup>
import { computed, onMounted, ref } from "vue";
import { api } from "../lib/api.js";
import { range } from "../lib/range.js";
import { adminHref } from "../lib/url.js";
import { longDate, num } from "../lib/format.js";
import { formatYerevanDateTime } from "../lib/time.js";
import PageHeader from "../components/PageHeader.vue";
import RangePicker from "../components/RangePicker.vue";
import StatCard from "../components/StatCard.vue";
import Card from "../components/Card.vue";
import BarList from "../components/BarList.vue";
import TimeChart from "../components/TimeChart.vue";
import Donut from "../components/Donut.vue";
import EmptyState from "../components/EmptyState.vue";

const data = ref(null);
const loading = ref(true);
const error = ref("");
const showAllRecent = ref(false);

let seq = 0;
async function load() {
  const mine = ++seq;
  loading.value = true;
  error.value = "";
  try {
    const res = await api.getBotsReport({ from: range.from, to: range.to });
    if (mine === seq) data.value = res;
  } catch (e) {
    if (mine === seq) error.value = e.message || "Failed to load report";
  } finally {
    if (mine === seq) loading.value = false;
  }
}
onMounted(load);

const CATEGORY_COLORS = {
  search: "#4f46e5",
  social: "#0ea5e9",
  ai: "#8b5cf6",
  seo: "#14b8a6",
  ads: "#f59e0b",
  monitoring: "#84cc16",
  archive: "#a16207",
  script: "#ef4444",
  headless: "#ec4899",
  other: "#94a3b8",
};
const CATEGORY_BADGE = {
  search: "bg-indigo-100 text-indigo-700",
  social: "bg-sky-100 text-sky-700",
  ai: "bg-violet-100 text-violet-700",
  seo: "bg-teal-100 text-teal-700",
  ads: "bg-amber-100 text-amber-700",
  monitoring: "bg-lime-100 text-lime-700",
  archive: "bg-yellow-100 text-yellow-800",
  script: "bg-red-100 text-red-700",
  headless: "bg-pink-100 text-pink-700",
  other: "bg-slate-100 text-slate-600",
};
const catName = (key) => data.value?.categories.find((c) => c.key === key)?.name ?? key;

const cur = computed(() => data.value?.totals.current);
const prev = computed(() => data.value?.totals.previous);
const periodLabel = computed(() =>
  range.from === range.to ? longDate(range.from) : `${longDate(range.from)} – ${longDate(range.to)}`
);

const activeCategories = computed(() => (data.value?.byCategory ?? []).map((c) => c.key));
const chartSets = computed(() =>
  activeCategories.value.map((k) => ({
    label: catName(k),
    data: data.value.series.map((s) => s[k] || 0),
    color: CATEGORY_COLORS[k] || "#94a3b8",
  }))
);
const donut = computed(() =>
  (data.value?.byCategory ?? []).map((c) => ({ name: c.name, count: c.hits, color: CATEGORY_COLORS[c.key] || "#94a3b8" }))
);
const recent = computed(() => (showAllRecent.value ? data.value.recent : data.value.recent.slice(0, 10)));

// Verified crawlers we care about most for SEO / sharing.
const seoWatch = computed(() => (data.value?.byPlatform ?? []).filter((p) => ["search", "social", "ai"].includes(p.category)));
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader title="Bots & crawlers" :subtitle="periodLabel">
      <RangePicker @change="load" />
    </PageHeader>

    <p v-if="error" class="rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm px-4 py-3">
      {{ error }} <button class="underline ml-2" @click="load">Retry</button>
    </p>
    <div v-if="!data && loading" class="grid grid-cols-2 lg:grid-cols-4 gap-3 animate-pulse">
      <div v-for="i in 4" :key="i" class="h-24 rounded-xl bg-slate-200"></div>
    </div>

    <template v-if="data">
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 transition-opacity" :class="loading ? 'opacity-60' : ''">
        <StatCard label="Bot hits" :value="num(cur.botHits)" :current="cur.botHits" :previous="prev.botHits" accent="amber" hint="Page views by crawlers" />
        <StatCard label="Share of traffic" :value="data.botShare.toFixed(1) + '%'" hint="Bots ÷ all page views" accent="rose" />
        <StatCard label="Platforms" :value="num(cur.platforms)" :current="cur.platforms" :previous="prev.platforms" accent="indigo" :hint="num(cur.agents) + ' distinct crawlers'" />
        <StatCard label="Pages crawled" :value="num(cur.pagesCrawled)" :current="cur.pagesCrawled" :previous="prev.pagesCrawled" accent="sky" :hint="cur.botAdClicks ? num(cur.botAdClicks) + ' bot ad clicks' : 'No bot ad clicks'" />
      </div>

      <EmptyState
        v-if="!cur.botHits"
        title="No bot traffic in this period"
        text="Search engines and social crawlers are recorded as soon as they request a page. Try a longer period."
      />

      <template v-else>
        <div class="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <Card class="xl:col-span-2" title="Bot activity" :subtitle="(data.range.hourly ? 'Hourly' : 'Daily') + ' hits by type (GMT+4)'">
            <TimeChart :labels="data.series.map((s) => s.date)" :datasets="chartSets" type="bar" stacked />
          </Card>
          <Card title="By type">
            <div class="flex flex-col items-center gap-4">
              <Donut :items="donut">
                <div>
                  <p class="text-2xl font-bold text-slate-900">{{ num(cur.botHits) }}</p>
                  <p class="text-xs text-slate-500">bot hits</p>
                </div>
              </Donut>
              <ul class="w-full space-y-1.5 text-sm">
                <li v-for="d in donut" :key="d.name" class="flex items-center justify-between gap-2">
                  <span class="inline-flex items-center gap-2 min-w-0"><span class="h-2.5 w-2.5 rounded-full shrink-0" :style="{ background: d.color }"></span><span class="truncate">{{ d.name }}</span></span>
                  <span class="tabular-nums text-slate-700">{{ num(d.count) }}</span>
                </li>
              </ul>
            </div>
          </Card>
        </div>

        <Card title="Platforms" subtitle="Who is visiting — grouped by owner (e.g. Googlebot variants roll up into Google)" flush>
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="text-left text-xs uppercase tracking-wide text-slate-400 border-b border-slate-100">
                  <th class="py-2 pl-4 sm:pl-5 pr-3 font-medium">Platform</th>
                  <th class="py-2 px-3 font-medium">Type</th>
                  <th class="py-2 px-3 font-medium text-right">Hits</th>
                  <th class="py-2 px-3 font-medium text-right hidden sm:table-cell">Pages</th>
                  <th class="py-2 px-3 font-medium text-right hidden md:table-cell">IPs</th>
                  <th class="py-2 px-3 font-medium text-right hidden md:table-cell">Ad clicks</th>
                  <th class="py-2 pl-3 pr-4 sm:pr-5 font-medium text-right hidden sm:table-cell">Last seen</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="p in data.byPlatform" :key="p.name" class="border-b border-slate-50 hover:bg-slate-50">
                  <td class="py-2 pl-4 sm:pl-5 pr-3 font-medium text-slate-800">{{ p.name }}</td>
                  <td class="py-2 px-3 whitespace-nowrap">
                    <span class="text-xs font-semibold px-2 py-0.5 rounded-full" :class="CATEGORY_BADGE[p.category] || CATEGORY_BADGE.other">{{ catName(p.category) }}</span>
                  </td>
                  <td class="py-2 px-3 text-right tabular-nums font-medium">{{ num(p.hits) }}</td>
                  <td class="py-2 px-3 text-right tabular-nums text-slate-500 hidden sm:table-cell">{{ num(p.pages) }}</td>
                  <td class="py-2 px-3 text-right tabular-nums text-slate-500 hidden md:table-cell">{{ num(p.ips) }}</td>
                  <td class="py-2 px-3 text-right tabular-nums text-slate-500 hidden md:table-cell">{{ num(p.adClicks) }}</td>
                  <td class="py-2 pl-3 pr-4 sm:pr-5 text-right text-slate-500 whitespace-nowrap hidden sm:table-cell">{{ formatYerevanDateTime(p.lastSeen) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>

        <div class="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <Card title="Crawlers" subtitle="Specific user-agents (e.g. Googlebot Smartphone vs Desktop)" flush>
            <ul class="divide-y divide-slate-50">
              <li v-for="a in data.byAgent.slice(0, 12)" :key="a.name + a.agent" class="flex items-center justify-between gap-3 px-4 sm:px-5 py-2 text-sm">
                <div class="min-w-0">
                  <p class="truncate text-slate-800">{{ a.agent }}</p>
                  <p class="text-xs text-slate-400">{{ a.name }} · last {{ formatYerevanDateTime(a.lastSeen) }}</p>
                </div>
                <span class="shrink-0 tabular-nums font-medium text-slate-900">{{ num(a.hits) }}</span>
              </li>
            </ul>
          </Card>
          <Card title="Most crawled pages" flush>
            <ul class="divide-y divide-slate-50">
              <li v-for="p in data.topPages.slice(0, 12)" :key="p.path" class="flex items-center justify-between gap-3 px-4 sm:px-5 py-2 text-sm">
                <div class="min-w-0">
                  <p class="truncate text-slate-800" :title="p.path">{{ p.path }}</p>
                  <p class="text-xs text-slate-400">{{ p.bots }} {{ p.bots === 1 ? "bot" : "bots" }}</p>
                </div>
                <span class="shrink-0 tabular-nums font-medium text-slate-900">{{ num(p.hits) }}</span>
              </li>
            </ul>
          </Card>
        </div>

        <Card v-if="seoWatch.length" title="SEO & sharing watch" subtitle="Search engines, social previews and AI crawlers that reached the site">
          <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div v-for="p in seoWatch.slice(0, 8)" :key="p.name" class="rounded-lg border border-slate-200 p-3">
              <p class="text-sm font-medium text-slate-800 truncate">{{ p.name }}</p>
              <p class="text-lg font-bold tabular-nums text-slate-900">{{ num(p.pages) }} <span class="text-xs font-normal text-slate-400">pages</span></p>
              <p class="text-xs text-slate-400">{{ num(p.hits) }} hits · {{ catName(p.category) }}</p>
            </div>
          </div>
        </Card>

        <Card title="Latest bot hits" flush>
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="text-left text-xs uppercase tracking-wide text-slate-400 border-b border-slate-100">
                  <th class="py-2 pl-4 sm:pl-5 pr-3 font-medium">Time</th>
                  <th class="py-2 px-3 font-medium">Bot</th>
                  <th class="py-2 px-3 font-medium hidden md:table-cell">IP</th>
                  <th class="py-2 px-3 font-medium">Page</th>
                  <th class="py-2 pl-3 pr-4 sm:pr-5 font-medium hidden lg:table-cell">User-Agent</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in recent" :key="r.id" class="border-b border-slate-50 align-top">
                  <td class="py-2 pl-4 sm:pl-5 pr-3 whitespace-nowrap text-slate-500">{{ formatYerevanDateTime(r.createdAt) }}</td>
                  <td class="py-2 px-3">
                    <p class="font-medium text-slate-800">{{ r.botName }}</p>
                    <p class="text-xs text-slate-400">{{ r.botAgent }}</p>
                  </td>
                  <td class="py-2 px-3 font-mono text-xs text-slate-500 hidden md:table-cell">{{ r.ip }}</td>
                  <td class="py-2 px-3 max-w-[200px] truncate">{{ r.path }}</td>
                  <td class="py-2 pl-3 pr-4 sm:pr-5 hidden lg:table-cell max-w-[320px] truncate text-xs text-slate-400" :title="r.userAgent || ''">{{ r.userAgent || "—" }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-if="data.recent.length > 10" class="px-4 sm:px-5 py-3 border-t border-slate-100">
            <button class="text-sm text-indigo-600 hover:underline" @click="showAllRecent = !showAllRecent">
              {{ showAllRecent ? "Show fewer" : `Show all ${data.recent.length}` }}
            </button>
          </div>
        </Card>
      </template>

      <p class="text-xs text-slate-400">
        Detection is User-Agent based and not verified by reverse DNS, so a client can pretend to be a known crawler.
        <template v-if="data.classifiedSince">Classification has been recorded since {{ data.classifiedSince }} (GMT+4); earlier visits count as humans.</template>
        Bots are excluded from the <a :href="adminHref('/')" class="underline">Dashboard</a> human figures.
      </p>
    </template>
  </div>
</template>
