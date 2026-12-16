<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useRoute } from "vue-router";
import { defaultLocale, getDictionary, isLocale } from "../i18n";
import { getAdById, trackClick } from "../lib/api";
import { trackAdClick, trackPageView } from "../lib/fbPixel";

const REDIRECT_DELAY_MS = 2000;

// User agents of the built-in browsers in the Facebook, Messenger and Instagram apps.
const IN_APP_RE = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|FBSV|Messenger|Instagram/i;

const SIMULATABLE_ENVS = ["in_app_android", "in_app_ios", "in_app_other", "browser"];

function detect(simulate) {
  if (simulate && SIMULATABLE_ENVS.includes(simulate)) return simulate;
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
const copied = ref(false);
let redirectTimer = null;

onMounted(async () => {
  const robotsMeta = document.createElement("meta");
  robotsMeta.name = "robots";
  robotsMeta.content = "noindex, nofollow";
  document.head.appendChild(robotsMeta);

  const adId = route.params.adId;
  let data = null;
  try {
    data = await getAdById(adId);
  } catch {
    data = null;
  }
  if (!data || !isSafeUrl(data.partnerUrl)) {
    notFound.value = true;
    window.location.replace(homeHref);
    return;
  }
  ad.value = data;

  const rawSimulate = Array.isArray(route.query.simulate) ? route.query.simulate[0] : route.query.simulate;
  env.value = detect(rawSimulate);

  // This page is only reached by clicking an ad, so report the click as
  // Facebook's AddToCart. The URL is then marked tracked so opening the same
  // link again (e.g. from the in-app "open in browser" flow) doesn't double count.
  const url = new URL(window.location.href);
  trackPageView(pixelId);
  if (!url.searchParams.has("tracked")) {
    trackAdClick(pixelId, data.id);
    trackClick(data.id, locale, route.path, data.placement);
    url.searchParams.set("tracked", "1");
    window.history.replaceState(null, "", url.toString());
  }

  if (env.value === "browser") {
    redirectTimer = setTimeout(() => window.location.replace(data.partnerUrl), REDIRECT_DELAY_MS);
  } else if (env.value.startsWith("in_app")) {
    openInBrowser();
  }
});

onUnmounted(() => {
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

const partnerLogoUrl = computed(() => {
  if (!ad.value) return null;
  try {
    const host = new URL(ad.value.partnerUrl).hostname;
    return `https://www.google.com/s2/favicons?sz=128&domain=${host}`;
  } catch {
    return null;
  }
});
</script>

<template>
  <div class="flex-1 flex items-center justify-center bg-slate-100 p-4 min-h-screen">
    <div v-if="env === 'detecting' || (!ad && !notFound)" class="w-8 h-8 rounded-full border-4 border-slate-300 border-t-slate-700 animate-spin" />

    <div v-else-if="env === 'browser'" class="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl text-center flex flex-col items-center gap-4">
      <div class="flex items-center gap-3">
        <img src="/go-logo.jpeg" alt="" class="h-24 w-auto max-w-[140px] object-contain" />
        <svg class="h-7 w-10 text-blue-500 animate-pulse" viewBox="0 0 48 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M2 12H44M44 12L33 2M44 12L33 22" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <img v-if="partnerLogoUrl" :src="partnerLogoUrl" alt="" class="h-12 w-12 object-contain rounded-lg" />
      </div>
      <div class="w-8 h-8 rounded-full border-4 border-slate-300 border-t-slate-700 animate-spin" />
      <h1 class="text-xl font-bold text-slate-900">{{ labels.go_redirect_title }}</h1>
    </div>

    <div v-if="inApp" role="dialog" aria-modal="true" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4">
      <div class="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl text-center flex flex-col gap-4">
        <div class="flex items-center justify-center gap-3">
          <img src="/go-logo.jpeg" alt="" class="h-24 w-auto max-w-[140px] object-contain" />
          <svg class="h-7 w-10 text-blue-500 animate-pulse" viewBox="0 0 48 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M2 12H44M44 12L33 2M44 12L33 22" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
          <img v-if="partnerLogoUrl" :src="partnerLogoUrl" alt="" class="h-12 w-12 object-contain rounded-lg" />
          <div v-else class="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-2xl">🌐</div>
        </div>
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
