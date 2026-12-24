<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { api } from "../lib/api.js";
import { range } from "../lib/range.js";
import { countryName, flag, num, placementLabel } from "../lib/format.js";
import { formatYerevanDateTime } from "../lib/time.js";
import PageHeader from "../components/PageHeader.vue";
import RangePicker from "../components/RangePicker.vue";
import Card from "../components/Card.vue";
import EmptyState from "../components/EmptyState.vue";

function hostOf(url) {
  if (!url) return "—";
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

// escapeOutcome is only set for clicks intercepted inside the Facebook/
// Instagram in-app browser (see adLink.js) - null means the click wasn't
// in-app (no "open in browser?" prompt to escape).
const ESCAPE_OUTCOME_LABELS = { opened: "Opened browser", declined: "Stayed in app" };
const escapeOutcomeLabel = (o) => ESCAPE_OUTCOME_LABELS[o] ?? "—";
function escapeOutcomeClass(o) {
  if (o === "opened") return "bg-emerald-100 text-emerald-700";
  if (o === "declined") return "bg-amber-100 text-amber-700";
  return "bg-slate-100 text-slate-400";
}

const rows = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(50);
const countries = ref([]);
const loading = ref(true);
const error = ref("");
const filters = reactive({ type: "humans", country: "" });

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)));
const params = () => ({ from: range.from, to: range.to, type: filters.type, country: filters.country });

let seq = 0;
async function load(resetPage = false) {
  if (resetPage === true) page.value = 1;
  const mine = ++seq;
  loading.value = true;
  error.value = "";
  try {
    const data = await api.getClicks({ ...params(), page: page.value });
    if (mine !== seq) return;
    rows.value = data.rows;
    total.value = data.total;
    pageSize.value = data.pageSize;
    countries.value = data.countries || [];
  } catch (e) {
    if (mine === seq) error.value = e.message || "Failed to load clicks";
  } finally {
    if (mine === seq) loading.value = false;
  }
}
onMounted(load);

function goToPage(p) {
  if (p < 1 || p > totalPages.value) return;
  page.value = p;
  load();
}
const csvUrl = computed(() => api.clicksCsvUrl(params()));
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader title="Ad clicks" :subtitle="loading ? 'Loading…' : `${num(total)} clicks in the selected period`">
      <RangePicker @change="load(true)" />
    </PageHeader>

    <div class="flex flex-wrap items-center gap-2">
      <div class="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 shadow-sm" role="group" aria-label="Visitor type">
        <button
          v-for="t in [['humans', 'Humans'], ['all', 'All'], ['bots', 'Bots']]"
          :key="t[0]"
          type="button"
          @click="filters.type = t[0]; load(true)"
          class="px-2.5 py-1.5 text-sm rounded-md"
          :class="filters.type === t[0] ? 'bg-indigo-600 text-white font-medium' : 'text-slate-600 hover:bg-slate-100'"
        >
          {{ t[1] }}
        </button>
      </div>
      <select
        v-model="filters.country"
        @change="load(true)"
        aria-label="Country"
        class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm shadow-sm"
      >
        <option value="">All countries</option>
        <option v-for="c in countries" :key="c" :value="c">{{ flag(c) }} {{ countryName(c) }}</option>
      </select>
      <a
        :href="csvUrl"
        download
        class="ml-auto rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 shadow-sm hover:bg-slate-50"
      >
        Export CSV
      </a>
    </div>

    <p v-if="error" class="rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm px-4 py-3">
      {{ error }} <button class="underline ml-2" @click="load()">Retry</button>
    </p>

    <Card flush>
      <div v-if="loading && !rows.length" class="p-5 space-y-3 animate-pulse">
        <div v-for="i in 5" :key="i" class="h-10 rounded bg-slate-100"></div>
      </div>
      <EmptyState v-else-if="!rows.length" title="No ad clicks match these filters" text="Try a longer period or switch the visitor type." />
      <template v-else>
        <ul class="md:hidden divide-y divide-slate-100" :class="loading ? 'opacity-60' : ''">
          <li v-for="c in rows" :key="c.id" class="flex items-start gap-3 px-4 py-3 text-sm">
            <div class="h-10 w-16 shrink-0 rounded-md overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
              <img v-if="c.imageUrl" :src="c.imageUrl" alt="" class="max-h-full max-w-full object-contain" />
              <span v-else class="text-[10px] text-slate-400">deleted</span>
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-slate-800 truncate">{{ hostOf(c.partnerUrl) }}</p>
              <p class="text-xs text-slate-500 truncate">{{ flag(c.country) }} {{ c.country || "—" }} · {{ placementLabel(c.placement) }} · {{ c.path }}</p>
              <p class="text-[11px] text-slate-400">
                {{ formatYerevanDateTime(c.createdAt) }} · <span class="font-mono">{{ c.ip ?? "—" }}</span>
              </p>
              <div class="mt-1 flex gap-1 flex-wrap">
                <span v-if="c.visitorType === 'bot'" class="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700">Bot · {{ c.botName }}</span>
                <span v-if="c.escapeOutcome" class="text-[10px] font-semibold px-1.5 py-0.5 rounded-full" :class="escapeOutcomeClass(c.escapeOutcome)">{{ escapeOutcomeLabel(c.escapeOutcome) }}</span>
              </div>
            </div>
          </li>
        </ul>
        <div class="hidden md:block overflow-x-auto" :class="loading ? 'opacity-60' : ''">
          <table class="w-full text-sm">
            <thead>
              <tr class="text-left text-xs uppercase tracking-wide text-slate-400 border-b border-slate-100">
                <th class="py-2 pl-5 pr-3 font-medium">Time (GMT+4)</th>
                <th class="py-2 px-3 font-medium">Ad</th>
                <th class="py-2 px-3 font-medium">Placement</th>
                <th class="py-2 px-3 font-medium">Country</th>
                <th class="py-2 px-3 font-medium">From page</th>
                <th class="py-2 px-3 font-medium">IP</th>
                <th class="py-2 px-3 font-medium">Visitor</th>
                <th class="py-2 pl-3 pr-5 font-medium">FB/IG in-app</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in rows" :key="c.id" class="border-b border-slate-50 hover:bg-slate-50">
                <td class="py-2 pl-5 pr-3 whitespace-nowrap text-slate-600">{{ formatYerevanDateTime(c.createdAt) }}</td>
                <td class="py-2 px-3">
                  <div class="flex items-center gap-3">
                    <div class="h-10 w-16 shrink-0 rounded-md overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
                      <img v-if="c.imageUrl" :src="c.imageUrl" alt="" class="max-h-full max-w-full object-contain" />
                      <span v-else class="text-[10px] text-slate-400">deleted</span>
                    </div>
                    <span class="max-w-[200px] truncate text-slate-700" :title="c.partnerUrl ?? ''">{{ hostOf(c.partnerUrl) }}</span>
                  </div>
                </td>
                <td class="py-2 px-3 whitespace-nowrap">{{ placementLabel(c.placement) }}</td>
                <td class="py-2 px-3 whitespace-nowrap">{{ flag(c.country) }} {{ c.country || "—" }}</td>
                <td class="py-2 px-3 max-w-[180px] truncate">{{ c.path }}</td>
                <td class="py-2 px-3 font-mono text-xs text-slate-500">{{ c.ip ?? "—" }}</td>
                <td class="py-2 px-3 whitespace-nowrap">
                  <span v-if="c.visitorType === 'bot'" class="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700" :title="c.botAgent || ''">Bot · {{ c.botName }}</span>
                  <span v-else class="text-xs text-slate-500">{{ c.browser }} · {{ c.deviceType }}</span>
                </td>
                <td class="py-2 pl-3 pr-5 whitespace-nowrap">
                  <span class="text-xs font-semibold px-2 py-0.5 rounded-full" :class="escapeOutcomeClass(c.escapeOutcome)">{{ escapeOutcomeLabel(c.escapeOutcome) }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
      <div v-if="totalPages > 1" class="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-slate-100">
        <button @click="goToPage(page - 1)" :disabled="page <= 1" class="text-sm px-3 py-1.5 rounded-md border border-slate-300 text-slate-700 disabled:opacity-40">Previous</button>
        <span class="text-sm text-slate-500">Page {{ num(page) }} of {{ num(totalPages) }}</span>
        <button @click="goToPage(page + 1)" :disabled="page >= totalPages" class="text-sm px-3 py-1.5 rounded-md border border-slate-300 text-slate-700 disabled:opacity-40">Next</button>
      </div>
    </Card>
  </div>
</template>
