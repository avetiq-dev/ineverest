<script setup>
defineProps({ title: String, subtitle: String });
</script>

<template>
  <div class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
    <div class="min-w-0">
      <h1 class="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">{{ title }}</h1>
      <p v-if="subtitle" class="text-sm text-slate-500 mt-0.5">{{ subtitle }}</p>
    </div>
    <div class="flex flex-wrap items-center gap-2"><slot /></div>
  </div>
</template>
