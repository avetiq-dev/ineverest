<script setup>
import { computed, ref } from "vue";
import { t } from "../i18n";
import { SITE_URL } from "../lib/seo";

const props = defineProps({
  locale: { type: String, required: true },
  path: { type: String, required: true },
  title: { type: String, default: "" },
});

const copied = ref(false);
const url = computed(() => `${SITE_URL}${props.path}`);

const links = computed(() => {
  const u = encodeURIComponent(url.value);
  const text = encodeURIComponent(props.title);
  return {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    whatsapp: `https://wa.me/?text=${text}%20${u}`,
    telegram: `https://t.me/share/url?url=${u}&text=${text}`,
    twitter: `https://twitter.com/intent/tweet?url=${u}&text=${text}`,
  };
});

async function copyLink() {
  try {
    await navigator.clipboard.writeText(url.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  } catch {
    // clipboard API unavailable; silently ignore
  }
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-3">
    <span class="text-sm font-semibold text-slate-500">{{ t(locale, "share_label") }}</span>
    <a
      :href="links.facebook"
      target="_blank"
      rel="noopener noreferrer"
      class="px-3 py-1.5 rounded-lg bg-[#1877F2] text-white text-sm font-medium hover:opacity-90"
    >
      Facebook
    </a>
    <a
      :href="links.whatsapp"
      target="_blank"
      rel="noopener noreferrer"
      class="px-3 py-1.5 rounded-lg bg-[#25D366] text-white text-sm font-medium hover:opacity-90"
    >
      WhatsApp
    </a>
    <a
      :href="links.telegram"
      target="_blank"
      rel="noopener noreferrer"
      class="px-3 py-1.5 rounded-lg bg-[#229ED9] text-white text-sm font-medium hover:opacity-90"
    >
      Telegram
    </a>
    <a
      :href="links.twitter"
      target="_blank"
      rel="noopener noreferrer"
      class="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:opacity-90"
    >
      X
    </a>
    <button
      type="button"
      @click="copyLink"
      class="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
    >
      {{ copied ? t(locale, "share_copied") : t(locale, "share_copy_link") }}
    </button>
  </div>
</template>
