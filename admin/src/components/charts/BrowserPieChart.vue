<script setup>
import { computed } from "vue";
import { Pie } from "vue-chartjs";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";

ChartJS.register(ArcElement, Tooltip, Legend);

const COLORS = ["#4f46e5", "#06b6d4", "#f59e0b", "#ef4444", "#10b981", "#8b5cf6", "#ec4899"];

const props = defineProps({
  data: { type: Array, default: () => [] },
});

const chartData = computed(() => ({
  labels: props.data.map((d) => d.name),
  datasets: [
    {
      data: props.data.map((d) => d.count),
      backgroundColor: props.data.map((_, i) => COLORS[i % COLORS.length]),
    },
  ],
}));

const options = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { position: "bottom", labels: { font: { size: 11 } } } },
};
</script>

<template>
  <div style="height: 280px">
    <Pie :data="chartData" :options="options" />
  </div>
</template>
