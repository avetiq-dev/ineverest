<script setup>
import { t } from "../i18n";

defineProps({
  locale: { type: String, required: true },
});

const year = new Date().getFullYear();
</script>

<template>
  <footer class="mt-auto bg-slate-900 text-slate-300">
    <div class="max-w-6xl mx-auto px-4 py-8 flex flex-col md:flex-row items-center justify-between gap-4">
      <p class="text-sm">&copy; {{ year }} {{ t(locale, "siteName") }}. {{ t(locale, "footer_rights") }}</p>
      <a :href="`/${locale}/privacy`" class="text-sm hover:text-white underline">
        {{ t(locale, "footer_privacy") }}
      </a>
    </div>
  </footer>
</template>
