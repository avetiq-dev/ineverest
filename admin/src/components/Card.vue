<script setup>
defineProps({ title: String, subtitle: String, flush: Boolean });
</script>

<template>
  <section class="rounded-xl border border-slate-200 bg-white shadow-sm min-w-0">
    <header v-if="title || $slots.actions" class="flex items-start justify-between gap-3 px-4 sm:px-5 pt-4">
      <div class="min-w-0">
        <h2 class="font-semibold text-slate-800">{{ title }}</h2>
        <p v-if="subtitle" class="text-xs text-slate-500 mt-0.5">{{ subtitle }}</p>
      </div>
      <slot name="actions" />
    </header>
    <div :class="flush ? 'pt-3' : 'p-4 sm:p-5 pt-3'"><slot /></div>
  </section>
</template>
