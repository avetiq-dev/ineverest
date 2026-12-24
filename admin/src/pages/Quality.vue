<script setup>
import { computed, onMounted, ref } from "vue";
import { api } from "../lib/api.js";
import { range } from "../lib/range.js";
import { adminHref } from "../lib/url.js";
import { countryName, flag, longDate, num } from "../lib/format.js";
import PageHeader from "../components/PageHeader.vue";
import RangePicker from "../components/RangePicker.vue";
import StatCard from "../components/StatCard.vue";
import Card from "../components/Card.vue";
import BarList from "../components/BarList.vue";
import TimeChart from "../components/TimeChart.vue";
import ScoreGauge from "../components/ScoreGauge.vue";
import VerdictBadge from "../components/VerdictBadge.vue";
import SegmentTable from "../components/SegmentTable.vue";
import EmptyState from "../components/EmptyState.vue";

const data = ref(null);
const loading = ref(true);
const error = ref("");
const tab = ref("overview");
const TABS = [
  ["overview", "Overview"],
  ["sources", "Sources & countries"],
  ["articles", "Articles"],
  ["visitors", "Visitors"],
  ["alerts", "Alerts"],
];

let seq = 0;
async function load() {
  const mine = ++seq;
  loading.value = true;
  error.value = "";
  try {
    const res = await api.getQuality({ from: range.from, to: range.to });
    if (mine === seq) data.value = res;
  } catch (e) {
    if (mine === seq) error.value = e.message || "Failed to load report";
  } finally {
    if (mine === seq) loading.value = false;
  }
}
onMounted(load);

const periodLabel = computed(() =>
  range.from === range.to ? longDate(range.from) : `${longDate(range.from)} – ${longDate(range.to)}`
);
const k = computed(() => data.value?.kpis);
const p = computed(() => data.value?.previous);
const score = computed(() => data.value?.score);
const pct = (x, d = 0) => (x === null || x === undefined ? "—" : `${(x * 100).toFixed(d)}%`);
const sec = (s) => (s === null || s === undefined ? "—" : s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);
const fmtComponent = (c) => (c.value === null ? "no data yet" : c.fmt === "pct" ? pct(c.value, 1) : c.value.toFixed(2));
const countryLabel = (c) => `${flag(c)} ${countryName(c)}`;
const scoreDelta = computed(() => (score.value?.value != null && score.value.previous != null ? score.value.value - score.value.previous : null));

const BAR_TONE = { emerald: "bg-emerald-500", sky: "bg-sky-500", amber: "bg-amber-500", rose: "bg-rose-500", slate: "bg-slate-300" };
const INSIGHT_STYLE = {
  good: ["bg-emerald-50 border-emerald-200", "text-emerald-600", "✔"],
  warn: ["bg-amber-50 border-amber-200", "text-amber-600", "!"],
  bad: ["bg-rose-50 border-rose-200", "text-rose-600", "✖"],
  info: ["bg-slate-50 border-slate-200", "text-slate-500", "i"],
};
const SEG_BAR = { emerald: "bg-emerald-500", sky: "bg-sky-500", indigo: "bg-indigo-500", rose: "bg-rose-500", slate: "bg-slate-300" };

const trendLabels = computed(() => data.value.trend.map((t) => t.date));
const trendSets = computed(() => [
  { label: "Engaged %", data: data.value.trend.map((t) => (t.engagementRate == null ? null : +(t.engagementRate * 100).toFixed(1))), color: "#10b981" },
  { label: "Ad click rate %", data: data.value.trend.map((t) => +(t.clickRate * 100).toFixed(2)), color: "#6366f1" },
]);
const sessionSets = computed(() => [{ label: "Sessions", data: data.value.trend.map((t) => t.sessions), color: "#0ea5e9" }]);
const frequencyItems = computed(() => (data.value?.visitors.frequency ?? []).map((f) => ({ name: f.name, count: f.count })));
const articleSort = ref("views");
const articles = computed(() => {
  const list = [...(data.value?.articles ?? [])];
  const by = articleSort.value;
  if (by === "views") return list;
  const key = { clickRate: "clickRate", engagement: "engagementRate", read: "avgReadSec" }[by];
  return list.sort((a, b) => (b[key] ?? -1) - (a[key] ?? -1));
});
const articleHref = (a) => `/article/${a.slug}`;
const measured = computed(() => k.value && k.value.trackedSessions >= 10);
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader title="Traffic quality" :subtitle="periodLabel">
      <RangePicker @change="load" />
    </PageHeader>

    <p v-if="error" class="rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm px-4 py-3">
      {{ error }} <button class="underline ml-2" @click="load">Retry</button>
    </p>
    <div v-if="!data && loading" class="space-y-3 animate-pulse">
      <div class="h-44 rounded-xl bg-slate-200"></div>
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3"><div v-for="i in 4" :key="i" class="h-24 rounded-xl bg-slate-200"></div></div>
    </div>

    <template v-if="data">
      <!-- Tabs -->
      <nav class="flex gap-1 overflow-x-auto border-b border-slate-200 -mb-1">
        <button
          v-for="[key, label] in TABS"
          :key="key"
          class="px-3.5 py-2 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition"
          :class="tab === key ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'"
          @click="tab = key"
        >
          {{ label }}
          <span v-if="key === 'alerts' && data.suspicious.ips.length" class="ml-1 rounded-full bg-rose-100 text-rose-700 text-[11px] px-1.5">{{ data.suspicious.ips.length }}</span>
        </button>
      </nav>

      <div :class="loading ? 'opacity-60 transition-opacity' : ''" class="flex flex-col gap-5">
        <EmptyState v-if="!k.sessions" title="No human traffic in this period" text="Pick a longer period." />

        <!-- OVERVIEW -->
        <template v-else-if="tab === 'overview'">
          <Card>
            <div class="flex flex-col md:flex-row gap-6 md:items-center">
              <div class="flex items-center gap-5">
                <ScoreGauge :value="score.value" :tone="score.tone" />
                <div>
                  <p class="text-xs uppercase tracking-wide text-slate-500">Traffic quality</p>
                  <p class="mt-1"><VerdictBadge :verdict="score" /></p>
                  <p v-if="scoreDelta !== null" class="mt-2 text-sm" :class="scoreDelta >= 0 ? 'text-emerald-600' : 'text-rose-600'">
                    {{ scoreDelta >= 0 ? "▲" : "▼" }} {{ Math.abs(scoreDelta) }} pts vs previous period
                  </p>
                  <p v-if="score.partial" class="mt-2 text-xs text-amber-700 max-w-[14rem]">
                    Partial score: reading time isn't measured yet for this period.
                  </p>
                  <p v-else-if="k.measuredShare !== null && k.measuredShare < 0.9" class="mt-2 text-xs text-slate-500 max-w-[14rem]">
                    Reading data covers {{ pct(k.measuredShare) }} of sessions in this period — the score gets more accurate with time.
                  </p>
                </div>
              </div>
              <ul class="flex-1 grid sm:grid-cols-2 gap-x-6 gap-y-3 min-w-0">
                <li v-for="c in score.components" :key="c.key" :title="c.hint">
                  <div class="flex justify-between text-sm gap-2">
                    <span class="text-slate-700">{{ c.label }}</span>
                    <span class="tabular-nums text-slate-500">{{ fmtComponent(c) }}</span>
                  </div>
                  <div class="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div class="h-full rounded-full transition-all" :class="BAR_TONE[c.verdict.tone]" :style="{ width: c.points === null ? 0 : Math.round((c.points / c.weight) * 100) + '%' }"></div>
                  </div>
                </li>
              </ul>
            </div>
          </Card>

          <Card title="What this means" subtitle="Plain-language findings, most important first">
            <ul class="space-y-2">
              <li v-for="(i, idx) in data.insights" :key="idx" class="flex gap-3 rounded-lg border px-3.5 py-2.5" :class="INSIGHT_STYLE[i.tone][0]">
                <span class="font-bold w-4 text-center shrink-0" :class="INSIGHT_STYLE[i.tone][1]">{{ INSIGHT_STYLE[i.tone][2] }}</span>
                <div class="min-w-0">
                  <p class="text-sm font-semibold text-slate-800">{{ i.title }}</p>
                  <p class="text-sm text-slate-600">{{ i.text }}</p>
                </div>
              </li>
            </ul>
          </Card>

          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Sessions" :value="num(k.sessions)" :current="k.sessions" :previous="p.sessions" accent="sky" :hint="num(k.visitors) + ' visitors'" />
            <StatCard label="Engaged sessions" :value="measured ? pct(k.engagementRate) : '—'" :current="k.engagementRate ?? undefined" :previous="p.engagementRate ?? 0" accent="emerald" :hint="measured ? 'Bounce rate ' + pct(k.bounceRate) : 'Collecting data…'" />
            <StatCard label="Avg read time" :value="sec(k.avgReadSec)" accent="indigo" hint="Per page, visible time" />
            <StatCard label="Ad click rate" :value="pct(k.clickRate, 2)" :current="k.clickRate ?? 0" :previous="p.clickRate ?? 0" accent="amber" :hint="num(k.clicks) + ' clicks'" />
            <StatCard label="Pages / session" :value="k.pagesPerSession ?? '—'" :current="k.pagesPerSession ?? 0" :previous="p.pagesPerSession ?? 0" accent="slate" />
            <StatCard label="Returning visitors" :value="pct(k.returningRate, 1)" :current="k.returningRate ?? 0" :previous="p.returningRate ?? 0" accent="sky" />
            <StatCard label="Human traffic" :value="pct(k.humanShare, 1)" :current="k.humanShare ?? 0" :previous="p.humanShare ?? 0" accent="emerald" :hint="num(k.bots) + ' bot hits excluded'" />
            <StatCard label="Page views" :value="num(k.visits)" :current="k.visits" :previous="p.visits" accent="slate" />
          </div>

          <div class="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <Card title="Quality over time" :subtitle="(data.range.hourly ? 'Hourly' : 'Daily') + ' engaged sessions and ad click rate'">
              <TimeChart :labels="trendLabels" :datasets="trendSets" />
            </Card>
            <Card title="Sessions" :subtitle="data.range.hourly ? 'Hourly' : 'Daily'">
              <TimeChart :labels="trendLabels" :datasets="sessionSets" type="bar" />
            </Card>
          </div>

          <Card title="How is this calculated?">
            <div class="text-sm text-slate-600 space-y-2">
              <p><b>Session</b> — one visit by one person; a new session starts after 30 minutes of inactivity. Bots are excluded.</p>
              <p><b>Engaged session</b> — the visitor stayed {{ data.thresholds.engagedSeconds }}s+ on a page or scrolled {{ data.thresholds.engagedScroll }}%+, opened 2+ pages, or clicked an ad. Everything else is a <b>bounce</b>.</p>
              <p><b>Score 0–100</b> — weighted mix: engaged sessions 35, ad click rate 25, pages per session 15, human traffic 15, returning visitors 10. 75+ Excellent · 55+ Good · 35+ Fair · below 35 Poor.</p>
              <p>Segments with fewer than {{ data.thresholds.minSample }} sessions show "Not enough data" instead of a verdict.</p>
              <p v-if="data.meta.engagementSince" class="text-xs text-slate-400">Reading time and scroll are measured since {{ data.meta.engagementSince }} (GMT+4); older visits only count for clicks and pages.</p>
            </div>
          </Card>
        </template>

        <!-- SOURCES -->
        <template v-else-if="tab === 'sources'">
          <Card title="Traffic sources" subtitle="Where visitors come from — and which ones are worth it" flush>
            <SegmentTable :rows="data.sources" label="Source" />
          </Card>
          <Card title="Countries" subtitle="Quality by visitor country" flush>
            <SegmentTable :rows="data.countries" label="Country" :format="countryLabel" />
          </Card>
          <div class="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <Card title="Devices" flush><SegmentTable :rows="data.devices" label="Device" :show-engagement="measured" /></Card>
            <Card title="Languages" flush><SegmentTable :rows="data.languages" label="Language" :show-engagement="measured" /></Card>
          </div>
          <Card title="Entry pages" subtitle="The first page of each session" flush>
            <SegmentTable :rows="data.entryPages" label="Page" />
          </Card>
        </template>

        <!-- ARTICLES -->
        <template v-else-if="tab === 'articles'">
          <Card title="Articles" subtitle="Which articles readers like and which earn clicks" flush>
            <template #actions>
              <select v-model="articleSort" class="mt-0.5 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm">
                <option value="views">Most viewed</option>
                <option value="clickRate">Best ad CTR</option>
                <option value="engagement">Most engaged</option>
                <option value="read">Longest read</option>
              </select>
            </template>
            <div class="overflow-x-auto">
              <table class="w-full text-sm">
                <thead>
                  <tr class="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
                    <th class="px-4 sm:px-5 py-2 font-medium">Article</th>
                    <th class="px-2 py-2 font-medium text-right">Views</th>
                    <th class="px-2 py-2 font-medium text-right hidden sm:table-cell">Readers</th>
                    <th class="px-2 py-2 font-medium text-right" title="Visitors who read 15s+ or scrolled 50%+">Engaged</th>
                    <th class="px-2 py-2 font-medium text-right hidden md:table-cell" title="Scrolled 75%+">Read to end</th>
                    <th class="px-2 py-2 font-medium text-right hidden md:table-cell">Read time</th>
                    <th class="px-2 py-2 font-medium text-right">Ad CTR</th>
                    <th class="px-4 sm:px-5 py-2 font-medium text-right">Verdict</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="a in articles" :key="a.slug" class="border-b border-slate-100 last:border-0 align-top">
                    <td class="px-4 sm:px-5 py-2.5 max-w-[22rem]">
                      <p class="font-medium text-slate-800 truncate" :title="a.title">{{ a.title }}</p>
                      <p class="text-xs text-slate-400 truncate">{{ a.category || "—" }} · top: {{ a.topSource }}, {{ countryName(a.topCountry) }}</p>
                    </td>
                    <td class="px-2 py-2.5 text-right tabular-nums">{{ num(a.views) }}</td>
                    <td class="px-2 py-2.5 text-right tabular-nums text-slate-500 hidden sm:table-cell">{{ num(a.readers) }}</td>
                    <td class="px-2 py-2.5 text-right tabular-nums">{{ pct(a.engagementRate) }}</td>
                    <td class="px-2 py-2.5 text-right tabular-nums hidden md:table-cell">{{ pct(a.readThrough) }}</td>
                    <td class="px-2 py-2.5 text-right tabular-nums text-slate-600 hidden md:table-cell">{{ sec(a.avgReadSec) }}</td>
                    <td class="px-2 py-2.5 text-right tabular-nums">{{ pct(a.clickRate, 1) }}</td>
                    <td class="px-4 sm:px-5 py-2.5 text-right"><VerdictBadge :verdict="a.verdict" small /></td>
                  </tr>
                  <tr v-if="!articles.length"><td colspan="8" class="px-5 py-6 text-center text-slate-400">No article views</td></tr>
                </tbody>
              </table>
            </div>
          </Card>
          <Card title="Categories" flush>
            <div class="overflow-x-auto">
              <table class="w-full text-sm">
                <thead>
                  <tr class="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
                    <th class="px-4 sm:px-5 py-2 font-medium">Category</th>
                    <th class="px-2 py-2 font-medium text-right">Articles</th>
                    <th class="px-2 py-2 font-medium text-right">Views</th>
                    <th class="px-2 py-2 font-medium text-right">Engaged</th>
                    <th class="px-4 sm:px-5 py-2 font-medium text-right">Ad CTR</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="c in data.categories" :key="c.name" class="border-b border-slate-100 last:border-0">
                    <td class="px-4 sm:px-5 py-2.5 font-medium text-slate-800">{{ c.name }}</td>
                    <td class="px-2 py-2.5 text-right tabular-nums">{{ c.articles }}</td>
                    <td class="px-2 py-2.5 text-right tabular-nums">{{ num(c.views) }}</td>
                    <td class="px-2 py-2.5 text-right tabular-nums">{{ pct(c.engagementRate) }}</td>
                    <td class="px-4 sm:px-5 py-2.5 text-right tabular-nums">{{ pct(c.clickRate, 1) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
        </template>

        <!-- VISITORS -->
        <template v-else-if="tab === 'visitors'">
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Visitors" :value="num(data.visitors.total)" accent="sky" />
            <StatCard label="New" :value="num(data.visitors.newCount)" accent="indigo" hint="First time on the site" />
            <StatCard label="Returning" :value="num(data.visitors.returningCount)" accent="emerald" hint="Came back" />
            <StatCard label="Ad clickers" :value="num(data.visitors.segments[0].count)" accent="amber" :hint="pct(data.visitors.segments[0].share, 1) + ' of visitors'" />
          </div>
          <Card title="Who your visitors are" subtitle="Every visitor falls into exactly one group">
            <div class="flex h-4 w-full overflow-hidden rounded-full bg-slate-100 mb-4">
              <div v-for="s in data.visitors.segments" :key="s.key" :class="SEG_BAR[s.tone]" :style="{ width: s.share * 100 + '%' }" :title="s.label"></div>
            </div>
            <ul class="grid sm:grid-cols-2 gap-3">
              <li v-for="s in data.visitors.segments" :key="s.key" class="flex gap-3">
                <span class="mt-1.5 h-2.5 w-2.5 rounded-full shrink-0" :class="SEG_BAR[s.tone]"></span>
                <div class="min-w-0">
                  <p class="text-sm font-semibold text-slate-800">{{ s.label }} <span class="font-normal text-slate-500 tabular-nums">· {{ num(s.count) }} ({{ pct(s.share, 1) }})</span></p>
                  <p class="text-xs text-slate-500">{{ s.hint }}</p>
                </div>
              </li>
            </ul>
          </Card>
          <div class="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <Card title="Page views per visitor"><BarList :items="frequencyItems" /></Card>
            <Card title="Where clickers come from" subtitle="Countries with the most ad clickers">
              <BarList :items="data.visitors.clickersByCountry.map((c) => ({ name: countryLabel(c.name), count: c.count }))" />
              <p v-if="!data.visitors.clickersByCountry.length" class="text-sm text-slate-400">No clicks in this period.</p>
            </Card>
          </div>
        </template>

        <!-- ALERTS -->
        <template v-else-if="tab === 'alerts'">
          <Card title="Suspicious IP addresses" subtitle="Many visits, no reading, or repeated ad clicks — may be fraud, scrapers or shared networks" flush>
            <div class="overflow-x-auto">
              <table class="w-full text-sm">
                <thead>
                  <tr class="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
                    <th class="px-4 sm:px-5 py-2 font-medium">IP</th>
                    <th class="px-2 py-2 font-medium">Country</th>
                    <th class="px-2 py-2 font-medium text-right">Visits</th>
                    <th class="px-2 py-2 font-medium text-right">Clicks</th>
                    <th class="px-2 py-2 font-medium">Why</th>
                    <th class="px-4 sm:px-5 py-2 font-medium text-right">Risk</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="i in data.suspicious.ips" :key="i.ip" class="border-b border-slate-100 last:border-0">
                    <td class="px-4 sm:px-5 py-2.5 font-mono text-xs">{{ i.ip }}</td>
                    <td class="px-2 py-2.5 whitespace-nowrap">{{ countryLabel(i.country) }}</td>
                    <td class="px-2 py-2.5 text-right tabular-nums">{{ num(i.visits) }}</td>
                    <td class="px-2 py-2.5 text-right tabular-nums">{{ i.clicks }}</td>
                    <td class="px-2 py-2.5 text-slate-600">{{ i.reasons.join(" · ") }}</td>
                    <td class="px-4 sm:px-5 py-2.5 text-right">
                      <VerdictBadge :verdict="{ label: i.severity === 'high' ? 'High' : 'Medium', tone: i.severity === 'high' ? 'rose' : 'amber' }" small />
                    </td>
                  </tr>
                  <tr v-if="!data.suspicious.ips.length"><td colspan="6" class="px-5 py-6 text-center text-emerald-600">✔ Nothing suspicious found</td></tr>
                </tbody>
              </table>
            </div>
          </Card>
          <Card title="Visitors who click a lot" subtitle="4+ ad clicks by one visitor" flush>
            <div class="overflow-x-auto">
              <table class="w-full text-sm">
                <thead>
                  <tr class="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
                    <th class="px-4 sm:px-5 py-2 font-medium">Visitor</th>
                    <th class="px-2 py-2 font-medium">Country</th>
                    <th class="px-2 py-2 font-medium">Device</th>
                    <th class="px-2 py-2 font-medium">IP</th>
                    <th class="px-4 sm:px-5 py-2 font-medium text-right">Clicks</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="c in data.suspicious.clickers" :key="c.visitor + c.ip" class="border-b border-slate-100 last:border-0">
                    <td class="px-4 sm:px-5 py-2.5 font-mono text-xs">{{ c.visitor }}</td>
                    <td class="px-2 py-2.5 whitespace-nowrap">{{ countryLabel(c.country) }}</td>
                    <td class="px-2 py-2.5">{{ c.device }}</td>
                    <td class="px-2 py-2.5 font-mono text-xs">{{ c.ip }}</td>
                    <td class="px-4 sm:px-5 py-2.5 text-right tabular-nums font-semibold">{{ c.clicks }}</td>
                  </tr>
                  <tr v-if="!data.suspicious.clickers.length"><td colspan="5" class="px-5 py-6 text-center text-slate-400">None</td></tr>
                </tbody>
              </table>
            </div>
          </Card>
          <p class="text-xs text-slate-400">Repeated clicks are not always fraud (people retry slow pages), but they cost advertisers money — review before trusting this traffic. Block an IP in Settings → Blacklisted IPs.</p>
        </template>
      </div>
    </template>
  </div>
</template>
