<script setup>
import { computed } from "vue";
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
  data: { type: Array, default: () => [] },
  label: { type: String, default: "Visits" },
  unit: { type: String, default: "visits" },
  color: { type: String, default: "#4f46e5" },
});

function formatDateLabel(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatDateFull(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

function withAlpha(hex, alpha) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

const chartData = computed(() => ({
  labels: props.data.map((d) => d.date),
  datasets: [
    {
      label: props.label,
      data: props.data.map((d) => d.count),
      borderColor: props.color,
      backgroundColor: withAlpha(props.color, 0.08),
      borderWidth: 2,
      pointRadius: 0,
      pointHoverRadius: 5,
      pointHitRadius: 20,
      pointBackgroundColor: props.color,
      pointHoverBackgroundColor: props.color,
      pointHoverBorderColor: "#fff",
      pointHoverBorderWidth: 2,
      tension: 0.3,
      fill: true,
    },
  ],
}));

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
      displayColors: false,
      callbacks: {
        title: (items) => formatDateFull(props.data[items[0].dataIndex]?.date ?? items[0].label),
        label: (item) => `${item.formattedValue} ${props.unit}`,
      },
    },
  },
  scales: {
    x: {
      ticks: {
        font: { size: 10 },
        callback(value) {
          const label = this.getLabelForValue(value);
          return formatDateLabel(label);
        },
      },
      grid: { display: false },
    },
    y: { beginAtZero: true, ticks: { precision: 0, font: { size: 11 } } },
  },
}));
</script>

<template>
  <div style="height: 280px">
    <Line :data="chartData" :options="options" />
  </div>
</template>
