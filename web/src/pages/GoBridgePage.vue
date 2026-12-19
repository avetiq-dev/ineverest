<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useRoute } from "vue-router";
import { defaultLocale, getDictionary, isLocale } from "../i18n";
import { getAdById, getSettings, trackClick } from "../lib/api";
import { trackAdClick, trackPageView } from "../lib/fbPixel";

const REDIRECT_DELAY_MS = 2000;

// How long to wait for the partner URL to respond before treating it as
// unreachable. Cross-origin responses are opaque (mode: "no-cors"), so this
// can't tell a real 200 from a soft 404 — it only catches links that fail
// outright: dead domains, connection refused, timeouts, DNS/SSL errors.
const REACHABILITY_TIMEOUT_MS = 3000;

async function isReachable(url) {
  try {
    await fetch(url, { mode: "no-cors", signal: AbortSignal.timeout(REACHABILITY_TIMEOUT_MS) });
    return true;
  } catch {
    return false;
  }
}

// User agents of the built-in browsers in the Facebook, Messenger and Instagram apps.
const IN_APP_RE = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|FBSV|Messenger|Instagram/i;

const SIMULATABLE_ENVS = ["in_app_android", "in_app_ios", "in_app_instagram_ios", "in_app_other", "browser"];

function detect(simulate) {
  if (simulate && SIMULATABLE_ENVS.includes(simulate)) return simulate;
  const ua = navigator.userAgent || "";
  if (!IN_APP_RE.test(ua)) return "browser";
  // intent:// is resolved by Android itself, outside the webview's JS sandbox,
  // so it works the same for Instagram as it does for Facebook/Messenger.
  if (/Android/i.test(ua)) return "in_app_android";
  if (/iPhone|iPad|iPod/i.test(ua)) {
    // Instagram's iOS webview no longer honors x-safari-*, but it does honor
    // its own native external-browser deep link host.
    return /Instagram/i.test(ua) ? "in_app_instagram_ios" : "in_app_ios";
  }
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
const homeHref = "/";
const labels = getDictionary(locale);

const notFound = ref(false);
const ad = ref(null);
const env = ref("detecting");
let redirectTimer = null;

onMounted(async () => {
  const robotsMeta = document.createElement("meta");
  robotsMeta.name = "robots";
  robotsMeta.content = "noindex, nofollow";
  document.head.appendChild(robotsMeta);

  const adId = route.params.adId;
  let data = null;
  try {
    data = await getAdById(adId, locale);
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

  if (env.value.startsWith("in_app")) {
    openInBrowser();
  } else {
    redirectTimer = setTimeout(async () => {
      const target = (await isReachable(data.partnerUrl)) ? data.partnerUrl : await resolveBackupUrl(data);
      window.location.replace(target);
    }, REDIRECT_DELAY_MS);
  }
});

// If the partner link didn't respond (e.g. blocked in the visitor's country),
// fall back first to the ad's own backup link (set per-ad in admin, since
// different campaigns need different backups), then to the site-wide default
// backup URL (Settings page), so admins don't have to set one per ad. If
// neither is set/safe, stay on the partner URL anyway — a dead link is still
// better than a silent no-op.
async function resolveBackupUrl(data) {
  if (data.backupUrl && isSafeUrl(data.backupUrl)) return data.backupUrl;
  try {
    const settings = await getSettings();
    if (settings?.defaultBackupUrl && isSafeUrl(settings.defaultBackupUrl)) return settings.defaultBackupUrl;
  } catch {
    // ignore, fall through to partnerUrl
  }
  return data.partnerUrl;
}

onUnmounted(() => {
  if (redirectTimer) clearTimeout(redirectTimer);
});

function openInBrowser() {
  const here = window.location.href;
  if (env.value === "in_app_android") {
    const url = new URL(here);
    window.location.href =
      `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=https;` +
      `action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;` +
      `package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(here)};end`;
  } else if (env.value === "in_app_instagram_ios") {
    window.location.href = `instagram://extbrowser/?url=${encodeURIComponent(here)}`;
  } else if (env.value === "in_app_ios") {
    window.location.href = `x-safari-${here}`;
  } else {
    window.open(here, "_blank");
  }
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

    <div v-else-if="inApp" class="w-8 h-8 rounded-full border-4 border-slate-300 border-t-slate-700 animate-spin" />
  </div>
</template>
