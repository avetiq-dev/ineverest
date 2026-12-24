<script setup>
import { computed, onMounted, ref } from "vue";
import { api } from "../lib/api.js";
import { range } from "../lib/range.js";
import { adminHref } from "../lib/url.js";
import { compact, countryName, flag, longDate, num, percent, placementLabel } from "../lib/format.js";
import { formatYerevanDateTime } from "../lib/time.js";
import PageHeader from "../components/PageHeader.vue";
import RangePicker from "../components/RangePicker.vue";
import StatCard from "../components/StatCard.vue";
import Card from "../components/Card.vue";
import BarList from "../components/BarList.vue";
import TimeChart from "../components/TimeChart.vue";
import Donut from "../components/Donut.vue";
import EmptyState from "../components/EmptyState.vue";
import ScoreGauge from "../components/ScoreGauge.vue";
import VerdictBadge from "../components/VerdictBadge.vue";

const data = ref(null);
const loading = ref(true);
const error = ref("");
const type = ref("humans");
const dimTab = ref("browser");

const TYPES = [
  { key: "humans", label: "Humans" },
  { key: "all", label: "Humans + bots" },
  { key: "bots", label: "Bots" },
];

// Traffic-health banner: independent of the main report, fails silently.
const health = ref(null);
let healthSeq = 0;
async function loadHealth() {
  const mine = ++healthSeq;
  try {
    const res = await api.getQuality({ from: range.from, to: range.to });
    if (mine === healthSeq) health.value = res;
  } catch {
    if (mine === healthSeq) health.value = null;
  }
}
const topInsights = computed(() => (health.value?.insights ?? []).filter((i) => i.tone !== "info").slice(0, 3));
const INSIGHT_DOT = { good: "bg-emerald-500", warn: "bg-amber-500", bad: "bg-rose-500" };

let seq = 0;
async function load() {
  loadHealth();
  const mine = ++seq;
  loading.value = true;
  error.value = "";
  try {
    const res = await api.getOverview({ from: range.from, to: range.to, type: type.value });
    if (mine === seq) data.value = res;
  } catch (e) {
    if (mine === seq) error.value = e.message || "Failed to load report";
  } finally {
    if (mine === seq) loading.value = false;
  }
}
onMounted(load);

const cur = computed(() => data.value?.totals.current);
const prev = computed(() => data.value?.totals.previous);
const ctr = computed(() => (cur.value?.visits ? (cur.value.clicks / cur.value.visits) * 100 : 0));
const prevCtr = computed(() => (prev.value?.visits ? (prev.value.clicks / prev.value.visits) * 100 : 0));

const periodLabel = computed(() =>
  range.from === range.to ? longDate(range.from) : `${longDate(range.from)} – ${longDate(range.to)}`
);

const chart = computed(() => {
  const s = data.value?.series ?? [];
  const labels = s.map((x) => x.date);
  if (type.value === "bots")
    return {
      labels,
      datasets: [
        { label: "Bot hits", data: s.map((x) => x.bots), color: "#f59e0b" },
        { label: "Bot ad clicks", data: s.map((x) => x.botClicks), color: "#ef4444", dashed: true },
      ],
    };
  const sets = [
    { label: type.value === "all" ? "Human visits" : "Visits", data: s.map((x) => x.humans), color: "#4f46e5" },
  ];
  if (type.value === "all") sets.push({ label: "Bot hits", data: s.map((x) => x.bots), color: "#f59e0b" });
  else sets.push({ label: "Unique visitors", data: s.map((x) => x.humansUnique), color: "#0ea5e9" });
  sets.push({ label: "Ad clicks", data: s.map((x) => x.clicks), color: "#10b981" });
  return { labels, datasets: sets };
});

const donut = computed(() => [
  { name: "Humans", count: cur.value?.humanVisits ?? 0, color: "#4f46e5" },
  { name: "Bots", count: cur.value?.botVisits ?? 0, color: "#f59e0b" },
]);

const funnel = computed(() => {
  const c = cur.value;
  if (!c) return [];
  const rows = [
    { name: "Visits", count: c.visits },
    { name: "Unique visitors", count: c.uniqueVisitors },
    { name: "Ad clickers", count: c.uniqueClickers },
    { name: "Ad clicks", count: c.clicks },
  ];
  return rows;
});
const escapeTotal = computed(() => (cur.value ? cur.value.escapeOpened + cur.value.escapeDeclined : 0));

const dimItems = computed(() => {
  const d = data.value;
  if (!d) return [];
  return { browser: d.byBrowser, os: d.byOs, device: d.byDevice, locale: d.byLocale }[dimTab.value] ?? [];
});
const DIM_TABS = [
  { key: "browser", label: "Browser" },
  { key: "os", label: "OS" },
  { key: "device", label: "Device" },
  { key: "locale", label: "Language" },
];

const uniqueOnly = ref(false);
const countryRows = computed(() => {
  const list = (data.value?.byCountry ?? []).map((c) =>
    uniqueOnly.value
      ? { code: c.code, main: c.unique, clicks: c.uniqueClickers, ctr: c.uniqueCtr }
      : { code: c.code, main: c.visits, unique: c.unique, clicks: c.clicks, ctr: c.ctr }
  );
  return list.sort((a, b) => b.main - a.main).slice(0, 15);
});
const maxCountry = computed(() => Math.max(1, ...countryRows.value.map((c) => c.main)));
const maxHour = computed(() => Math.max(1, ...(data.value?.byHour ?? []).map((h) => h.count)));
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader title="Dashboard" :subtitle="periodLabel">
      <div class="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 shadow-sm" role="group" aria-label="Traffic type">
        <button
          v-for="t in TYPES"
          :key="t.key"
          type="button"
          @click="type = t.key; load()"
          class="px-2.5 py-1.5 text-xs sm:text-sm rounded-md transition-colors"
          :class="type === t.key ? 'bg-indigo-600 text-white font-medium' : 'text-slate-600 hover:bg-slate-100'"
        >
          {{ t.label }}
        </button>
      </div>
      <RangePicker @change="load" />
    </PageHeader>

    <p v-if="error" class="rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm px-4 py-3">
      {{ error }} <button class="underline ml-2" @click="load">Retry</button>
    </p>

    <div v-if="!data && loading" class="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 animate-pulse">
      <div v-for="i in 6" :key="i" class="h-24 rounded-xl bg-slate-200"></div>
    </div>

    <a
      v-if="health && health.kpis.sessions"
      :href="adminHref('/quality')"
      class="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-slate-300 hover:shadow transition"
    >
      <div class="flex items-center gap-4">
        <ScoreGauge :value="health.score.value" :tone="health.score.tone" :size="88" />
        <div>
          <p class="text-xs uppercase tracking-wide text-slate-500">Traffic health</p>
          <VerdictBadge :verdict="health.score" class="mt-1" />
        </div>
      </div>
      <ul class="flex-1 space-y-1.5 min-w-0">
        <li v-for="(i, idx) in topInsights" :key="idx" class="flex items-start gap-2 text-sm text-slate-700">
          <span class="mt-1.5 h-2 w-2 rounded-full shrink-0" :class="INSIGHT_DOT[i.tone]"></span>
          <span class="min-w-0">{{ i.title }}</span>
        </li>
      </ul>
      <span class="text-sm font-medium text-indigo-600 whitespace-nowrap">Full report →</span>
    </a>

    <template v-if="data">
      <div class="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 transition-opacity" :class="loading ? 'opacity-60' : ''">
        <StatCard label="Visits" :value="num(cur.visits)" :current="cur.visits" :previous="prev.visits" accent="indigo" />
        <StatCard label="Unique visitors" :value="num(cur.uniqueVisitors)" :current="cur.uniqueVisitors" :previous="prev.uniqueVisitors" accent="sky" />
        <StatCard label="Ad clicks" :value="num(cur.clicks)" :current="cur.clicks" :previous="prev.clicks" accent="emerald" />
        <StatCard label="Unique clickers" :value="num(cur.uniqueClickers)" :current="cur.uniqueClickers" :previous="prev.uniqueClickers" accent="emerald" />
        <StatCard label="Click rate" :value="ctr.toFixed(1) + '%'" hint="Clicks ÷ visits" :current="ctr" :previous="prevCtr" accent="amber" />
        <StatCard
          label="Bot traffic"
          :value="data.humanShare === 100 && !cur.botVisits ? '0%' : (100 - data.humanShare).toFixed(1) + '%'"
          :hint="num(cur.botVisits) + ' bot hits'"
          :current="cur.botVisits"
          :previous="prev.botVisits"
          invert
          accent="rose"
          :to="adminHref('/bots')"
        />
      </div>

      <div class="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card class="xl:col-span-2" title="Traffic" :subtitle="data.range.hourly ? 'Hourly (GMT+4)' : 'Daily (GMT+4)'">
          <TimeChart :labels="chart.labels" :datasets="chart.datasets" :type="data.range.hourly ? 'bar' : 'line'" />
        </Card>
        <Card title="Humans vs bots" subtitle="Share of all page views">
          <div class="flex flex-col items-center gap-4">
            <Donut :items="donut">
              <div>
                <p class="text-2xl font-bold text-slate-900">{{ data.humanShare.toFixed(1) }}%</p>
                <p class="text-xs text-slate-500">human</p>
              </div>
            </Donut>
            <ul class="w-full space-y-1.5 text-sm">
              <li v-for="d in donut" :key="d.name" class="flex items-center justify-between">
                <span class="inline-flex items-center gap-2"><span class="h-2.5 w-2.5 rounded-full" :style="{ background: d.color }"></span>{{ d.name }}</span>
                <span class="tabular-nums text-slate-700">{{ num(d.count) }}</span>
              </li>
            </ul>
            <a :href="adminHref('/bots')" class="text-sm text-indigo-600 hover:underline self-start">Which bots? See bot report →</a>
          </div>
        </Card>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card title="Conversion funnel">
          <ul class="space-y-3">
            <li v-for="(f, i) in funnel" :key="f.name" class="text-sm">
              <div class="flex justify-between">
                <span class="text-slate-700">{{ f.name }}</span>
                <span class="tabular-nums font-medium text-slate-900">
                  {{ num(f.count) }}
                  <span v-if="i > 0 && funnel[0].count" class="text-xs text-slate-400 font-normal">· {{ percent(f.count, funnel[0].count) }}</span>
                </span>
              </div>
              <div class="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                <div class="h-full rounded-full bg-emerald-500" :style="{ width: (funnel[0].count ? (f.count / funnel[0].count) * 100 : 0) + '%' }"></div>
              </div>
            </li>
          </ul>
          <div class="mt-4 pt-3 border-t border-slate-100 text-sm" v-if="escapeTotal">
            <p class="font-medium text-slate-700">Facebook / Instagram in-app clicks</p>
            <p class="text-slate-500 text-xs mt-0.5">
              {{ num(cur.escapeOpened) }} opened the browser · {{ num(cur.escapeDeclined) }} stayed in app
              ({{ percent(cur.escapeOpened, escapeTotal, 0) }} escaped)
            </p>
          </div>
        </Card>
        <Card title="Traffic sources" subtitle="Referrer of each visit">
          <BarList :items="data.bySource" color="bg-sky-500" />
        </Card>
        <Card title="Audience">
          <template #actions>
            <div class="inline-flex rounded-md bg-slate-100 p-0.5">
              <button
                v-for="t in DIM_TABS"
                :key="t.key"
                @click="dimTab = t.key"
                class="px-2 py-1 text-xs rounded"
                :class="dimTab === t.key ? 'bg-white shadow-sm text-slate-900 font-medium' : 'text-slate-500'"
              >
                {{ t.label }}
              </button>
            </div>
          </template>
          <BarList :items="dimItems" :limit="dimTab === 'locale' ? 10 : 8" color="bg-indigo-500" />
        </Card>
      </div>

      <Card title="Countries" :subtitle="uniqueOnly ? 'Unique visitors, unique clickers and click rate by visitor country' : 'Visits, ad clicks and click rate by visitor country'" flush>
        <template #actions>
          <label class="mt-0.5 inline-flex items-center gap-2 text-sm text-slate-600 cursor-pointer select-none">
            <input v-model="uniqueOnly" type="checkbox" class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
            Unique only
          </label>
        </template>
        <EmptyState v-if="!data.byCountry.length" title="No visits in this period" />
        <div v-else class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="text-left text-xs uppercase tracking-wide text-slate-400 border-b border-slate-100">
                <th class="py-2 pl-4 sm:pl-5 pr-3 font-medium">Country</th>
                <th class="py-2 px-3 font-medium w-1/3 hidden sm:table-cell"></th>
                <th class="py-2 px-3 font-medium text-right">{{ uniqueOnly ? "Unique visitors" : "Visits" }}</th>
                <th v-if="!uniqueOnly" class="py-2 px-3 font-medium text-right hidden sm:table-cell">Unique</th>
                <th class="py-2 px-3 font-medium text-right">{{ uniqueOnly ? "Unique clickers" : "Clicks" }}</th>
                <th class="py-2 pl-3 pr-4 sm:pr-5 font-medium text-right">CTR</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in countryRows" :key="c.code" class="border-b border-slate-50 hover:bg-slate-50">
                <td class="py-2 pl-4 sm:pl-5 pr-3 whitespace-nowrap"><span class="mr-1.5">{{ flag(c.code) }}</span>{{ countryName(c.code) }}</td>
                <td class="py-2 px-3 hidden sm:table-cell">
                  <div class="h-1.5 rounded-full bg-slate-100"><div class="h-full rounded-full bg-indigo-500" :style="{ width: (c.main / maxCountry) * 100 + '%' }"></div></div>
                </td>
                <td class="py-2 px-3 text-right tabular-nums font-medium">{{ num(c.main) }}</td>
                <td v-if="!uniqueOnly" class="py-2 px-3 text-right tabular-nums text-slate-500 hidden sm:table-cell">{{ num(c.unique) }}</td>
                <td class="py-2 px-3 text-right tabular-nums">{{ num(c.clicks) }}</td>
                <td class="py-2 pl-3 pr-4 sm:pr-5 text-right tabular-nums" :class="c.ctr >= 5 ? 'text-emerald-600 font-medium' : 'text-slate-500'">{{ c.ctr.toFixed(1) }}%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <div class="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Card title="Top pages" flush>
          <EmptyState v-if="!data.topPages.length" title="No visits in this period" />
          <ul v-else class="divide-y divide-slate-50">
            <li v-for="p in data.topPages.slice(0, 10)" :key="p.path" class="flex items-center justify-between gap-3 px-4 sm:px-5 py-2 text-sm">
              <div class="min-w-0">
                <p class="truncate text-slate-800" :title="p.title || p.path">{{ p.title || p.path }}</p>
                <p v-if="p.title" class="truncate text-xs text-slate-400">{{ p.path }}</p>
              </div>
              <span class="shrink-0 tabular-nums text-slate-900 font-medium">{{ num(p.count) }}</span>
            </li>
          </ul>
        </Card>
        <Card title="Ad performance" subtitle="Top ads by clicks" flush>
          <EmptyState v-if="!data.byAd.length" title="No ad clicks in this period" />
          <ul v-else class="divide-y divide-slate-50">
            <li v-for="a in data.byAd.slice(0, 8)" :key="a.adId" class="flex items-center gap-3 px-4 sm:px-5 py-2 text-sm">
              <div class="h-10 w-16 shrink-0 rounded-md overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
                <img v-if="a.imageUrl" :src="a.imageUrl" alt="" class="max-h-full max-w-full object-contain" />
                <span v-else class="text-[10px] text-slate-400">deleted</span>
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-slate-800">{{ placementLabel(a.placement) }}</p>
                <p class="text-xs text-slate-400">{{ num(a.unique) }} unique<template v-if="a.opened + a.declined"> · {{ num(a.opened) }} escaped in-app</template></p>
              </div>
              <span class="shrink-0 tabular-nums text-slate-900 font-medium">{{ num(a.clicks) }}</span>
            </li>
          </ul>
        </Card>
      </div>

      <div class="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card class="xl:col-span-2" title="Activity by hour of day" subtitle="GMT+4 — useful for scheduling campaigns">
          <TimeChart
            raw-labels
            type="bar"
            :height="200"
            :labels="data.byHour.map((h) => String(h.hour).padStart(2, '0') + ':00')"
            :datasets="[{ label: 'Visits', data: data.byHour.map((h) => h.count), color: '#818cf8' }]"
          />
        </Card>
        <Card title="Ad placements" subtitle="Where clicks come from">
          <BarList :items="data.byPlacement.map((p) => ({ name: placementLabel(p.name), count: p.count }))" color="bg-emerald-500" />
        </Card>
      </div>

      <Card title="Latest visits" flush>
        <EmptyState v-if="!data.recent.length" title="No visits in this period" />
        <div v-else class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="text-left text-xs uppercase tracking-wide text-slate-400 border-b border-slate-100">
                <th class="py-2 pl-4 sm:pl-5 pr-3 font-medium">Time</th>
                <th class="py-2 px-3 font-medium">Country</th>
                <th class="py-2 px-3 font-medium hidden md:table-cell">Visitor</th>
                <th class="py-2 px-3 font-medium hidden md:table-cell">Device</th>
                <th class="py-2 px-3 font-medium hidden lg:table-cell">IP</th>
                <th class="py-2 pl-3 pr-4 sm:pr-5 font-medium">Page</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="v in data.recent" :key="v.id" class="border-b border-slate-50">
                <td class="py-2 pl-4 sm:pl-5 pr-3 whitespace-nowrap text-slate-500">{{ formatYerevanDateTime(v.createdAt) }}</td>
                <td class="py-2 px-3 whitespace-nowrap">{{ flag(v.country) }} {{ v.country || "—" }}</td>
                <td class="py-2 px-3 hidden md:table-cell whitespace-nowrap">
                  <span v-if="v.visitorType === 'bot'" class="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">{{ v.botName }}</span>
                  <span v-else class="text-slate-600">{{ v.browser }} · {{ v.os }}</span>
                </td>
                <td class="py-2 px-3 hidden md:table-cell text-slate-600">{{ v.deviceType }}</td>
                <td class="py-2 px-3 hidden lg:table-cell font-mono text-xs text-slate-500">{{ v.ip }}</td>
                <td class="py-2 pl-3 pr-4 sm:pr-5 max-w-[220px] truncate">{{ v.path }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <p v-if="data.classifiedSince" class="text-xs text-slate-400">
        Bot detection is based on the browser's User-Agent and has been recorded since {{ data.classifiedSince }} (GMT+4).
        Earlier visits were not classified and are counted as humans. Crawlers that disguise themselves as browsers cannot be detected this way.
      </p>
    </template>
  </div>
</template>
