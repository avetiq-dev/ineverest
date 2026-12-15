<script setup>
import { computed } from "vue";
import { Bar } from "vue-chartjs";
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from "chart.js";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

const props = defineProps({
  data: { type: Array, default: () => [] },
});

const chartData = computed(() => {
  const top = props.data.slice(0, 8);
  return {
    labels: top.map((d) => d.name),
    datasets: [
      {
        label: "Visits",
        data: top.map((d) => d.count),
        backgroundColor: "#06b6d4",
        borderRadius: 4,
      },
    ],
  };
});

const options = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: false } },
  scales: {
    x: { ticks: { font: { size: 11 } }, grid: { display: false } },
    y: { beginAtZero: true, ticks: { precision: 0, font: { size: 11 } } },
  },
};
</script>

<template>
  <div style="height: 280px">
    <Bar :data="chartData" :options="options" />
  </div>
</template>
