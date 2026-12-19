<script setup>
import { onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { activeLocale, t } from "../i18n";
import { getAd, trackVisit } from "../lib/api";
import { useSettings } from "../lib/useSettings";
import { trackPageView } from "../lib/fbPixel";
import { BOTTOM_ANCHOR_HEIGHT_PX, TOP_ANCHOR_HEIGHT_PX } from "../lib/adConstants";
import Header from "../components/Header.vue";
import Footer from "../components/Footer.vue";
import FixedAdSlot from "../components/ads/FixedAdSlot.vue";
import OverlayAdManager from "../components/ads/OverlayAdManager.vue";

const route = useRoute();
const locale = activeLocale;

const settings = useSettings();
const pixelId = import.meta.env.VITE_FB_PIXEL_ID || undefined;

const topAd = ref(null);
const bottomAd = ref(null);
const leftAd = ref(null);
const rightAd = ref(null);
const fullPageAd = ref(null);
const rewardedAd = ref(null);

async function loadAds() {
  const [top, bottom, left, right, full, rewarded] = await Promise.all([
    getAd("top_anchor", "banner_thin", locale.value),
    getAd("bottom_anchor", "banner_wide", locale.value),
    getAd("left_sidebar", "portrait", locale.value),
    getAd("right_sidebar", "portrait", locale.value),
    getAd("full_page", "portrait", locale.value),
    getAd("rewarded", "portrait", locale.value),
  ]);
  topAd.value = top;
  bottomAd.value = bottom;
  leftAd.value = left;
  rightAd.value = right;
  fullPageAd.value = full;
  rewardedAd.value = rewarded;
}

function handleTopAnchorDismissed() {
  topAd.value = null;
}

async function refreshRewarded() {
  rewardedAd.value = await getAd("rewarded", "portrait", locale.value);
}

onMounted(loadAds);

watch(locale, loadAds);

watch(
  () => route.fullPath,
  () => {
    trackVisit(route.path, locale.value, document.referrer);
    trackPageView(pixelId);
  },
  { immediate: true }
);
</script>

<template>
  <div class="flex flex-col min-h-screen" :style="{ paddingBottom: bottomAd ? `${BOTTOM_ANCHOR_HEIGHT_PX}px` : 0 }">
    <FixedAdSlot :locale="locale" placement="top_anchor" :ad="topAd" @top-anchor-dismissed="handleTopAnchorDismissed" />
    <Header :locale="locale" :top-offset-px="topAd ? TOP_ANCHOR_HEIGHT_PX : 0" />
    <main class="flex-1 w-full max-w-6xl mx-auto px-4 py-8">
      <RouterView />
    </main>
    <Footer :locale="locale" />
    <FixedAdSlot :locale="locale" placement="bottom_anchor" :ad="bottomAd" />
    <FixedAdSlot :locale="locale" placement="left_sidebar" :ad="leftAd" />
    <FixedAdSlot :locale="locale" placement="right_sidebar" :ad="rightAd" />
    <OverlayAdManager
      :full-page-ad="fullPageAd"
      :rewarded-ad="rewardedAd"
      :label="t(locale, 'ad_placeholder')"
      :close-label="t(locale, 'ad_close')"
      :locale="locale"
      :rewarded-delay-seconds="settings.rewardedDelaySeconds"
      :rewarded-scroll-percent="settings.rewardedScrollPercent"
      :rewarded-repeat-enabled="settings.rewardedRepeatEnabled"
      :rewarded-repeat-seconds="settings.rewardedRepeatSeconds"
      @request-rewarded="refreshRewarded"
    />
  </div>
</template>
