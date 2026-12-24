<script setup>
import { computed } from "vue";
import { Bar, Line } from "vue-chartjs";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { longDate, shortDate } from "../lib/format.js";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend, Filler);

const props = defineProps({
  labels: { type: Array, default: () => [] },
  // [{ label, data, color, dashed? }]
  datasets: { type: Array, default: () => [] },
  type: { type: String, default: "line" }, // line | bar
  stacked: Boolean,
  height: { type: Number, default: 260 },
  rawLabels: Boolean, // do not treat labels as dates
});

function alpha(hex, a) {
  const n = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

const chartData = computed(() => ({
  labels: props.labels,
  datasets: props.datasets.map((d) =>
    props.type === "bar"
      ? { label: d.label, data: d.data, backgroundColor: d.color, borderRadius: 3, maxBarThickness: 28 }
      : {
          label: d.label,
          data: d.data,
          borderColor: d.color,
          backgroundColor: alpha(d.color, 0.08),
          borderWidth: 2,
          borderDash: d.dashed ? [5, 4] : [],
          pointRadius: props.labels.length > 40 ? 0 : 2,
          pointHoverRadius: 5,
          pointHitRadius: 16,
          tension: 0.3,
          fill: !d.dashed && props.datasets.length <= 2,
        }
  ),
}));

const options = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: "index", intersect: false },
  plugins: {
    legend: { display: props.datasets.length > 1, position: "bottom", labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, color: "#475569" } },
    tooltip: {
      callbacks: { title: (items) => (props.rawLabels ? items[0].label : longDate(props.labels[items[0].dataIndex])) },
    },
  },
  scales: {
    x: {
      stacked: props.stacked,
      grid: { display: false },
      ticks: {
        color: "#94a3b8",
        maxRotation: 0,
        autoSkip: true,
        maxTicksLimit: 10,
        callback(v) {
          const l = this.getLabelForValue(v);
          return props.rawLabels ? l : shortDate(l);
        },
      },
    },
    y: { stacked: props.stacked, beginAtZero: true, ticks: { color: "#94a3b8", precision: 0 }, grid: { color: "#f1f5f9" } },
  },
}));
</script>

<template>
  <div :style="{ height: height + 'px' }">
    <Bar v-if="type === 'bar'" :data="chartData" :options="options" />
    <Line v-else :data="chartData" :options="options" />
  </div>
</template>
