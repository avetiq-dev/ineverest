<script setup>
import { computed } from "vue";
import { Doughnut } from "vue-chartjs";
import { Chart as ChartJS, ArcElement, Tooltip } from "chart.js";

ChartJS.register(ArcElement, Tooltip);

const props = defineProps({
  items: { type: Array, default: () => [] }, // [{ name, count, color }]
  size: { type: Number, default: 160 },
});

const data = computed(() => ({
  labels: props.items.map((i) => i.name),
  datasets: [{ data: props.items.map((i) => i.count), backgroundColor: props.items.map((i) => i.color), borderWidth: 0 }],
}));
const options = { cutout: "68%", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } };
</script>

<template>
  <div class="relative mx-auto" :style="{ width: size + 'px', height: size + 'px' }">
    <Doughnut :data="data" :options="options" />
    <div class="absolute inset-0 flex items-center justify-center text-center pointer-events-none"><slot /></div>
  </div>
</template>
