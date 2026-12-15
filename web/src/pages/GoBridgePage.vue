<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { defaultLocale, getDictionary, isLocale } from "../i18n";
import { getAdById, trackClick } from "../lib/api";
import { trackAdClick, trackPageView } from "../lib/fbPixel";

const REDIRECT_SECONDS = 3;

// User agents of the built-in browsers in the Facebook, Messenger and Instagram apps.
const IN_APP_RE = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|FBSV|Messenger|Instagram/i;

function detect() {
  const ua = navigator.userAgent || "";
  if (!IN_APP_RE.test(ua)) return "browser";
  if (/Android/i.test(ua)) return "in_app_android";
  if (/iPhone|iPad|iPod/i.test(ua)) return "in_app_ios";
  return "in_app_other";
}

function isSafeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

const route = useRoute();
const pixelId = import.meta.env.VITE_FB_PIXEL_ID || undefined;

const rawLang = Array.isArray(route.query.lang) ? route.query.lang[0] : route.query.lang;
const locale = isLocale(rawLang) ? rawLang : defaultLocale;
const homeHref = `/${locale}`;
const labels = getDictionary(locale);

const notFound = ref(false);
const ad = ref(null);
const env = ref("detecting");
const seconds = ref(REDIRECT_SECONDS);
const copied = ref(false);
let countdownInterval = null;
let redirectTimer = null;

onMounted(async () => {
  const adId = route.params.adId;
  const data = await getAdById(adId);
  if (!data || !isSafeUrl(data.partnerUrl)) {
    notFound.value = true;
    window.location.replace(homeHref);
    return;
  }
  ad.value = data;

  env.value = detect();

  // This page is only reached by clicking an ad, so report the click as
  // Facebook's AddToCart. The URL is then marked tracked so opening the same
  // link again (e.g. from the in-app "open in browser" flow) doesn't double count.
  const url = new URL(window.location.href);
  trackPageView(pixelId);
  if (!url.searchParams.has("tracked")) {
    trackAdClick(pixelId, data.id);
    trackClick(data.id, locale, route.path);
    url.searchParams.set("tracked", "1");
    window.history.replaceState(null, "", url.toString());
  }
});

watch(env, (value) => {
  if (value !== "browser" || !ad.value) return;
  countdownInterval = setInterval(() => {
    seconds.value = Math.max(0, seconds.value - 1);
  }, 1000);
  redirectTimer = setTimeout(() => window.location.replace(ad.value.partnerUrl), REDIRECT_SECONDS * 1000);
});

onUnmounted(() => {
  if (countdownInterval) clearInterval(countdownInterval);
  if (redirectTimer) clearTimeout(redirectTimer);
});

function openInBrowser() {
  const here = window.location.href;
  if (env.value === "in_app_android") {
    const url = new URL(here);
    window.location.href =
      `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=https;` +
      `package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(here)};end`;
  } else if (env.value === "in_app_ios") {
    window.location.href = `x-safari-${here}`;
  } else {
    window.open(here, "_blank");
  }
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(window.location.href);
  } catch {
    const input = document.createElement("input");
    input.value = window.location.href;
    document.body.appendChild(input);
    input.select();
    document.execCommand("copy");
    input.remove();
  }
  copied.value = true;
  setTimeout(() => (copied.value = false), 2500);
}

const inApp = computed(() => env.value.startsWith("in_app"));
const progressPct = computed(() => ((REDIRECT_SECONDS - seconds.value) / REDIRECT_SECONDS) * 100);
</script>

<template>
  <div class="flex-1 flex items-center justify-center bg-slate-100 p-4 min-h-screen">
    <div v-if="env === 'detecting' || !ad" class="w-8 h-8 rounded-full border-4 border-slate-300 border-t-slate-700 animate-spin" />

    <div v-else-if="env === 'browser'" class="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl text-center flex flex-col gap-4">
      <p class="text-xs font-semibold uppercase tracking-widest text-slate-400">{{ labels.siteName }}</p>
      <h1 class="text-xl font-bold text-slate-900">{{ labels.go_redirect_title }}</h1>
      <p class="text-slate-600" aria-live="polite">{{ labels.go_redirect_text.replace("{s}", String(seconds)) }}</p>
      <div class="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
        <div class="h-full bg-slate-800 rounded-full transition-[width] duration-1000 ease-linear" :style="{ width: `${progressPct}%` }" />
      </div>
      <a :href="ad.partnerUrl" rel="sponsored noopener" class="rounded-lg bg-slate-900 px-5 py-3 font-semibold text-white hover:bg-slate-700">
        {{ labels.go_continue }}
      </a>
      <a :href="homeHref" class="text-sm text-slate-500 underline">{{ labels.go_back }}</a>
    </div>

    <div v-if="inApp" role="dialog" aria-modal="true" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4">
      <div class="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl text-center flex flex-col gap-4">
        <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-2xl">🌐</div>
        <h1 class="text-xl font-bold text-slate-900">{{ labels.go_inapp_title }}</h1>
        <p class="text-slate-600">{{ labels.go_inapp_text }}</p>
        <button @click="openInBrowser" class="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">
          {{ labels.go_open_browser }}
        </button>
        <button @click="copyLink" class="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50">
          {{ copied ? labels.go_copied : labels.go_copy_link }}
        </button>
        <p class="text-sm text-slate-500">
          {{ env === "in_app_android" ? labels.go_inapp_hint_android : labels.go_inapp_hint_ios }}
        </p>
        <a :href="homeHref" class="text-sm text-slate-500 underline">{{ labels.go_back }}</a>
      </div>
    </div>
  </div>
</template>
