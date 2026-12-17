<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { api } from "../lib/api.js";
import { formatYerevanDateTime } from "../lib/time.js";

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

// escapeOutcome is only set for clicks intercepted inside the Facebook/
// Instagram in-app browser (see adLink.js) - null means the click wasn't
// in-app (no "open in browser?" prompt to escape).
const ESCAPE_OUTCOME_LABELS = { opened: "Opened browser", declined: "Stayed in app" };
function escapeOutcomeLabel(outcome) {
  return ESCAPE_OUTCOME_LABELS[outcome] ?? "—";
}
function escapeOutcomeClass(outcome) {
  if (outcome === "opened") return "bg-emerald-100 text-emerald-700";
  if (outcome === "declined") return "bg-amber-100 text-amber-700";
  return "bg-slate-100 text-slate-400";
}

const rows = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(50);
const loading = ref(true);

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)));

async function load() {
  loading.value = true;
  const data = await api.getClicks(page.value);
  rows.value = data.rows;
  total.value = data.total;
  page.value = data.page;
  pageSize.value = data.pageSize;
  loading.value = false;
}

onMounted(load);
watch(page, load);

function goToPage(p) {
  if (p < 1 || p > totalPages.value) return;
  page.value = p;
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <div class="flex items-center justify-between gap-3">
      <h1 class="text-2xl font-bold text-slate-900">Ad clicks</h1>
      <p class="text-sm text-slate-500">{{ total }} total</p>
    </div>

    <div class="bg-white rounded-xl border border-slate-200">
      <h2 class="font-semibold text-slate-800 p-4 sm:p-5 pb-3">Recent clicks</h2>
      <p v-if="loading" class="text-sm text-slate-400 px-4 sm:px-5 pb-5">Loading…</p>
      <p v-else-if="rows.length === 0" class="text-sm text-slate-400 px-4 sm:px-5 pb-5">No ad clicks yet</p>
      <template v-else>
        <ul class="md:hidden divide-y divide-slate-100">
          <li v-for="c in rows" :key="c.id" class="flex items-start gap-3 px-4 py-3 text-sm">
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
              <span
                v-if="c.escapeOutcome"
                class="inline-block mt-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
                :class="escapeOutcomeClass(c.escapeOutcome)"
              >
                {{ escapeOutcomeLabel(c.escapeOutcome) }}
              </span>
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
                <th class="py-2 pr-4">FB/IG in-app</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in rows" :key="c.id" class="border-b border-slate-100">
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
                <td class="py-2 pr-4 whitespace-nowrap">
                  <span class="text-xs font-semibold px-2 py-0.5 rounded-full" :class="escapeOutcomeClass(c.escapeOutcome)">
                    {{ escapeOutcomeLabel(c.escapeOutcome) }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
      <div v-if="totalPages > 1" class="flex items-center justify-between gap-3 px-4 sm:px-5 pb-4 sm:pb-5 pt-2 border-t border-slate-100">
        <button
          @click="goToPage(page - 1)"
          :disabled="page <= 1"
          class="text-sm px-3 py-1.5 rounded-md border border-slate-300 text-slate-700 disabled:opacity-40"
        >
          Previous
        </button>
        <span class="text-sm text-slate-500">Page {{ page }} of {{ totalPages }}</span>
        <button
          @click="goToPage(page + 1)"
          :disabled="page >= totalPages"
          class="text-sm px-3 py-1.5 rounded-md border border-slate-300 text-slate-700 disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  </div>
</template>
