<script setup>
import { computed, ref } from "vue";
import { Line } from "vue-chartjs";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Filler,
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler);

const props = defineProps({
  visitsByDay: { type: Array, default: () => [] },
  uniqueVisitsByDay: { type: Array, default: () => [] },
  clicksByDay: { type: Array, default: () => [] },
  uniqueClicksByDay: { type: Array, default: () => [] },
  escapeOpenedByDay: { type: Array, default: () => [] },
  escapeDeclinedByDay: { type: Array, default: () => [] },
  // "day" dates look like "2026-12-17", "hour" dates look like "2026-12-17 14:00".
  granularity: { type: String, default: "day" },
});

const showVisits = ref(true);
const showUniqueVisits = ref(false);
const showClicks = ref(true);
const showUniqueClicks = ref(false);
const showEscapeOpened = ref(false);
const showEscapeDeclined = ref(false);

const VISITS_COLOR = "#4f46e5";
const UNIQUE_VISITS_COLOR = "#06b6d4";
const CLICKS_COLOR = "#f59e0b";
const UNIQUE_CLICKS_COLOR = "#dc2626";
const ESCAPE_OPENED_COLOR = "#10b981";
const ESCAPE_DECLINED_COLOR = "#d97706";

function parseDate(dateStr) {
  return props.granularity === "hour" ? new Date(dateStr.replace(" ", "T") + ":00") : new Date(`${dateStr}T00:00:00`);
}

function formatDateLabel(dateStr) {
  const d = parseDate(dateStr);
  if (props.granularity === "hour") {
    return d.toLocaleTimeString(undefined, { hour: "numeric" });
  }
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatDateFull(dateStr) {
  const d = parseDate(dateStr);
  if (props.granularity === "hour") {
    return d.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

function withAlpha(hex, alpha) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

const dates = computed(() => {
  const set = new Set([
    ...props.visitsByDay.map((d) => d.date),
    ...props.uniqueVisitsByDay.map((d) => d.date),
    ...props.clicksByDay.map((d) => d.date),
    ...props.uniqueClicksByDay.map((d) => d.date),
    ...props.escapeOpenedByDay.map((d) => d.date),
    ...props.escapeDeclinedByDay.map((d) => d.date),
  ]);
  return [...set].sort();
});

function seriesFor(data) {
  const byDate = new Map(data.map((d) => [d.date, d.count]));
  return dates.value.map((date) => byDate.get(date) ?? 0);
}

const chartData = computed(() => {
  const datasets = [];
  if (showVisits.value) {
    datasets.push({
      label: "Visits",
      data: seriesFor(props.visitsByDay),
      borderColor: VISITS_COLOR,
      backgroundColor: withAlpha(VISITS_COLOR, 0.08),
      borderWidth: 2,
      pointRadius: 0,
      pointHoverRadius: 5,
      pointHitRadius: 20,
      pointBackgroundColor: VISITS_COLOR,
      pointHoverBackgroundColor: VISITS_COLOR,
      pointHoverBorderColor: "#fff",
      pointHoverBorderWidth: 2,
      tension: 0.3,
      fill: true,
      yAxisID: "y",
    });
  }
  if (showUniqueVisits.value) {
    datasets.push({
      label: "Unique visits",
      data: seriesFor(props.uniqueVisitsByDay),
      borderColor: UNIQUE_VISITS_COLOR,
      backgroundColor: withAlpha(UNIQUE_VISITS_COLOR, 0.08),
      borderWidth: 2,
      borderDash: [4, 3],
      pointRadius: 0,
      pointHoverRadius: 5,
      pointHitRadius: 20,
      pointBackgroundColor: UNIQUE_VISITS_COLOR,
      pointHoverBackgroundColor: UNIQUE_VISITS_COLOR,
      pointHoverBorderColor: "#fff",
      pointHoverBorderWidth: 2,
      tension: 0.3,
      fill: false,
      yAxisID: "y",
    });
  }
  if (showClicks.value) {
    datasets.push({
      label: "Clicks",
      data: seriesFor(props.clicksByDay),
      borderColor: CLICKS_COLOR,
      backgroundColor: withAlpha(CLICKS_COLOR, 0.08),
      borderWidth: 2,
      pointRadius: 0,
      pointHoverRadius: 5,
      pointHitRadius: 20,
      pointBackgroundColor: CLICKS_COLOR,
      pointHoverBackgroundColor: CLICKS_COLOR,
      pointHoverBorderColor: "#fff",
      pointHoverBorderWidth: 2,
      tension: 0.3,
      fill: true,
      yAxisID: "y1",
    });
  }
  if (showUniqueClicks.value) {
    datasets.push({
      label: "Unique clicks",
      data: seriesFor(props.uniqueClicksByDay),
      borderColor: UNIQUE_CLICKS_COLOR,
      backgroundColor: withAlpha(UNIQUE_CLICKS_COLOR, 0.08),
      borderWidth: 2,
      borderDash: [4, 3],
      pointRadius: 0,
      pointHoverRadius: 5,
      pointHitRadius: 20,
      pointBackgroundColor: UNIQUE_CLICKS_COLOR,
      pointHoverBackgroundColor: UNIQUE_CLICKS_COLOR,
      pointHoverBorderColor: "#fff",
      pointHoverBorderWidth: 2,
      tension: 0.3,
      fill: false,
      yAxisID: "y1",
    });
  }
  if (showEscapeOpened.value) {
    datasets.push({
      label: "Opened browser (FB/IG)",
      data: seriesFor(props.escapeOpenedByDay),
      borderColor: ESCAPE_OPENED_COLOR,
      backgroundColor: withAlpha(ESCAPE_OPENED_COLOR, 0.08),
      borderWidth: 2,
      borderDash: [2, 2],
      pointRadius: 0,
      pointHoverRadius: 5,
      pointHitRadius: 20,
      pointBackgroundColor: ESCAPE_OPENED_COLOR,
      pointHoverBackgroundColor: ESCAPE_OPENED_COLOR,
      pointHoverBorderColor: "#fff",
      pointHoverBorderWidth: 2,
      tension: 0.3,
      fill: false,
      yAxisID: "y1",
    });
  }
  if (showEscapeDeclined.value) {
    datasets.push({
      label: "Stayed in app (FB/IG)",
      data: seriesFor(props.escapeDeclinedByDay),
      borderColor: ESCAPE_DECLINED_COLOR,
      backgroundColor: withAlpha(ESCAPE_DECLINED_COLOR, 0.08),
      borderWidth: 2,
      borderDash: [2, 2],
      pointRadius: 0,
      pointHoverRadius: 5,
      pointHitRadius: 20,
      pointBackgroundColor: ESCAPE_DECLINED_COLOR,
      pointHoverBackgroundColor: ESCAPE_DECLINED_COLOR,
      pointHoverBorderColor: "#fff",
      pointHoverBorderWidth: 2,
      tension: 0.3,
      fill: false,
      yAxisID: "y1",
    });
  }
  return { labels: dates.value, datasets };
});

const options = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: "index", intersect: false },
  hover: { mode: "index", intersect: false },
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: "#1e293b",
      padding: 10,
      titleFont: { size: 12, weight: "600" },
      bodyFont: { size: 13 },
      displayColors: true,
      callbacks: {
        title: (items) => formatDateFull(dates.value[items[0].dataIndex]),
        label: (item) => `${item.dataset.label}: ${item.formattedValue}`,
      },
    },
  },
  scales: {
    x: {
      ticks: {
        font: { size: 10 },
        callback(value) {
          return formatDateLabel(this.getLabelForValue(value));
        },
      },
      grid: { display: false },
    },
    y: {
      display: showVisits.value || showUniqueVisits.value,
      beginAtZero: true,
      position: "left",
      ticks: { precision: 0, font: { size: 11 }, color: VISITS_COLOR },
      grid: { display: false },
    },
    y1: {
      display: showClicks.value || showUniqueClicks.value || showEscapeOpened.value || showEscapeDeclined.value,
      beginAtZero: true,
      position: "right",
      ticks: { precision: 0, font: { size: 11 }, color: CLICKS_COLOR },
      grid: { display: false },
    },
  },
}));
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex flex-wrap items-center gap-5">
      <label class="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
        <input type="checkbox" v-model="showVisits" class="accent-[#4f46e5]" />
        <span class="inline-block h-2.5 w-2.5 rounded-full" style="background:#4f46e5"></span>
        Visits
      </label>
      <label class="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
        <input type="checkbox" v-model="showUniqueVisits" class="accent-[#06b6d4]" />
        <span class="inline-block h-2.5 w-2.5 rounded-full" style="background:#06b6d4"></span>
        Unique visits
      </label>
      <label class="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
        <input type="checkbox" v-model="showClicks" class="accent-[#f59e0b]" />
        <span class="inline-block h-2.5 w-2.5 rounded-full" style="background:#f59e0b"></span>
        Clicks
      </label>
      <label class="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
        <input type="checkbox" v-model="showUniqueClicks" class="accent-[#dc2626]" />
        <span class="inline-block h-2.5 w-2.5 rounded-full" style="background:#dc2626"></span>
        Unique clicks
      </label>
      <label class="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
        <input type="checkbox" v-model="showEscapeOpened" class="accent-[#10b981]" />
        <span class="inline-block h-2.5 w-2.5 rounded-full" style="background:#10b981"></span>
        Opened browser (FB/IG)
      </label>
      <label class="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
        <input type="checkbox" v-model="showEscapeDeclined" class="accent-[#d97706]" />
        <span class="inline-block h-2.5 w-2.5 rounded-full" style="background:#d97706"></span>
        Stayed in app (FB/IG)
      </label>
    </div>
    <div style="height: 280px">
      <p
        v-if="!showVisits && !showUniqueVisits && !showClicks && !showUniqueClicks && !showEscapeOpened && !showEscapeDeclined"
        class="h-full flex items-center justify-center text-sm text-slate-400"
      >
        Select at least one series above
      </p>
      <Line v-else :data="chartData" :options="options" />
    </div>
  </div>
</template>
