<script setup>
defineProps({ title: { type: String, default: "No data yet" }, text: String });
</script>

<template>
  <div class="py-10 text-center">
    <p class="text-sm font-medium text-slate-600">{{ title }}</p>
    <p v-if="text" class="text-xs text-slate-400 mt-1 max-w-sm mx-auto">{{ text }}</p>
  </div>
</template>
