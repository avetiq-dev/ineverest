<script setup>
import { onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { adHref, handleAdClick, openAdLink } from "../../lib/adLink";
import { preloadImage } from "../../lib/useImageReady";

const FULL_PAGE_SHOW_DELAY_MS = 1500;
const FULL_PAGE_AUTO_DISMISS_MS = 8000;
const REWARDED_CLOSE_DELAY_MS = 5000;

const props = defineProps({
  fullPageAd: { type: Object, default: null },
  rewardedAd: { type: Object, default: null },
  label: { type: String, required: true },
  closeLabel: { type: String, required: true },
  locale: { type: String, required: true },
  rewardedDelaySeconds: { type: Number, required: true },
  rewardedScrollPercent: { type: Number, required: true },
  rewardedRepeatEnabled: { type: Boolean, default: false },
  rewardedRepeatSeconds: { type: Number, default: 30 },
});

const emit = defineEmits(["request-rewarded"]);

const route = useRoute();
const active = ref(null);
const canClose = ref(true);
const closeCountdown = ref(0);

let selectionCleanup = null;
let activeTimers = [];
let activeInterval = null;
let repeatTimer = null;
let rewardedShownOnce = false;
let rewardedShowCount = 0;

function setupSelection() {
  selectionCleanup?.();
  selectionCleanup = null;

  let chosen = null;
  if (props.fullPageAd) chosen = { ad: props.fullPageAd, kind: "full_page" };
  else if (props.rewardedAd) chosen = { ad: props.rewardedAd, kind: "rewarded" };
  if (!chosen) return;

  if (chosen.kind === "full_page") {
    let cancelled = false;
    const delay = new Promise((r) => setTimeout(r, FULL_PAGE_SHOW_DELAY_MS));
    Promise.all([preloadImage(chosen.ad.imageUrl), delay]).then(([loaded]) => {
      if (cancelled || !loaded) return;
      active.value = chosen;
      canClose.value = true;
    });
    selectionCleanup = () => {
      cancelled = true;
    };
    return;
  }

  if (rewardedShownOnce) {
    // Repeat show: the page/scroll gating already happened once, so just wait
    // for the (freshly fetched, randomly picked) image to preload and show it.
    let cancelled = false;
    preloadImage(chosen.ad.imageUrl).then((loaded) => {
      if (cancelled || !loaded) return;
      rewardedShowCount += 1;
      active.value = chosen;
      canClose.value = false;
    });
    selectionCleanup = () => {
      cancelled = true;
    };
    return;
  }

  let minDelayPassed = false;
  let scrolledEnough = false;
  let imageLoaded = false;
  let shown = false;
  let cancelled = false;

  function tryShow() {
    if (cancelled || shown || !minDelayPassed || !scrolledEnough || !imageLoaded) return;
    shown = true;
    rewardedShownOnce = true;
    rewardedShowCount += 1;
    active.value = chosen;
    canClose.value = false;
  }

  preloadImage(chosen.ad.imageUrl).then((loaded) => {
    imageLoaded = loaded;
    tryShow();
  });

  const minDelayTimer = setTimeout(() => {
    minDelayPassed = true;
    tryShow();
  }, props.rewardedDelaySeconds * 1000);

  const scrollThreshold = props.rewardedScrollPercent / 100;
  function onScroll() {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollable > 0 ? window.scrollY / scrollable : 1;
    if (progress >= scrollThreshold) {
      scrolledEnough = true;
      tryShow();
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  selectionCleanup = () => {
    cancelled = true;
    clearTimeout(minDelayTimer);
    window.removeEventListener("scroll", onScroll);
  };
}

function dismissActive(kind) {
  active.value = null;
  if (kind === "rewarded" && props.rewardedRepeatEnabled) {
    clearTimeout(repeatTimer);
    repeatTimer = setTimeout(() => {
      emit("request-rewarded");
    }, Math.max(1, props.rewardedRepeatSeconds) * 1000);
  }
}

function setupActiveTimers() {
  activeTimers.forEach(clearTimeout);
  activeTimers = [];
  if (activeInterval) clearInterval(activeInterval);
  activeInterval = null;

  if (!active.value) return;

  if (active.value.kind === "rewarded") {
    closeCountdown.value = Math.ceil(REWARDED_CLOSE_DELAY_MS / 1000);
    activeInterval = setInterval(() => {
      closeCountdown.value = Math.max(0, closeCountdown.value - 1);
    }, 1000);
    activeTimers.push(setTimeout(() => clearInterval(activeInterval), REWARDED_CLOSE_DELAY_MS));
    activeTimers.push(setTimeout(() => (canClose.value = true), REWARDED_CLOSE_DELAY_MS));
    return;
  }

  activeTimers.push(setTimeout(() => (active.value = null), FULL_PAGE_AUTO_DISMISS_MS));
}

watch(() => [props.fullPageAd, props.rewardedAd, props.rewardedDelaySeconds, props.rewardedScrollPercent], setupSelection, {
  immediate: true,
});
watch(active, setupActiveTimers);

watch(
  () => route.fullPath,
  () => {
    active.value = null;
    clearTimeout(repeatTimer);
    rewardedShownOnce = false;
    rewardedShowCount = 0;
    setupSelection();
  }
);

onMounted(() => {});
onUnmounted(() => {
  selectionCleanup?.();
  activeTimers.forEach(clearTimeout);
  if (activeInterval) clearInterval(activeInterval);
  clearTimeout(repeatTimer);
});

function handleCloseClick() {
  if (!canClose.value) return;
  const kind = active.value?.kind;
  if (kind === "rewarded" && rewardedShowCount >= 2) {
    const href = adHref(active.value.ad.id, props.locale);
    dismissActive(kind);
    openAdLink(href);
    return;
  }
  dismissActive(kind);
}
</script>

<template>
  <div v-if="active" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4">
    <div class="relative max-w-lg w-full flex flex-col items-center gap-2">
      <span class="self-start text-[10px] font-semibold uppercase tracking-widest text-white/70">
        {{ label }}
      </span>
      <div class="relative max-h-[80vh]">
        <a
          :href="adHref(active.ad.id, locale)"
          @click="(e) => handleAdClick(e, adHref(active.ad.id, locale))"
          rel="sponsored noopener noreferrer"
          target="_blank"
          class="block max-h-[80vh]"
        >
          <img :src="active.ad.imageUrl" alt="" class="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl" />
        </a>
        <button
          @click="handleCloseClick"
          :aria-label="closeLabel"
          :disabled="!canClose"
          aria-live="polite"
          :class="`absolute top-1.5 right-1.5 flex items-center justify-center w-5 h-5 rounded-full text-[11px] leading-none font-semibold shadow transition-colors ${
            canClose ? 'bg-white text-slate-800 hover:bg-slate-100' : 'bg-white/70 text-slate-700 cursor-not-allowed'
          }`"
        >
          {{ canClose ? "×" : closeCountdown }}
        </button>
      </div>
      <div v-if="active.kind === 'rewarded'" class="w-full h-1 bg-white/20 rounded-full overflow-hidden">
        <div
          class="h-full bg-white rounded-full transition-[width] duration-1000 ease-linear"
          :style="{
            width: canClose ? '100%' : `${(1 - closeCountdown / Math.ceil(5000 / 1000)) * 100}%`,
          }"
        />
      </div>
    </div>
  </div>
</template>
