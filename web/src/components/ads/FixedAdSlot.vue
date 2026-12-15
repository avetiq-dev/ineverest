<script setup>
import { t } from "../../i18n";
import { adHref } from "../../lib/adLink";
import DismissibleAd from "./DismissibleAd.vue";

const CONFIG = {
  top_anchor: {
    wrapperClassName:
      "fixed top-0 inset-x-0 z-40 h-24 flex justify-center items-center bg-white/95 backdrop-blur-sm border-b border-slate-200 px-2",
    imgClassName: "h-24 w-auto max-w-full object-contain rounded-sm",
    labelStyle: "badge",
  },
  bottom_anchor: {
    wrapperClassName:
      "fixed bottom-0 inset-x-0 z-40 h-24 flex justify-center items-center bg-white/95 backdrop-blur-sm border-t border-slate-200 px-2",
    imgClassName: "h-24 w-auto max-w-full object-contain rounded-sm",
    labelStyle: "badge",
  },
  left_sidebar: {
    wrapperClassName: "hidden xl:block fixed left-4 top-1/2 -translate-y-1/2 z-20 w-40",
    imgClassName: "w-full h-auto object-cover rounded-lg shadow-lg",
    labelStyle: "above",
  },
  right_sidebar: {
    wrapperClassName: "hidden xl:block fixed right-4 top-1/2 -translate-y-1/2 z-20 w-40",
    imgClassName: "w-full h-auto object-cover rounded-lg shadow-lg",
    labelStyle: "above",
  },
};

const props = defineProps({
  locale: { type: String, required: true },
  placement: { type: String, required: true },
  ad: { type: Object, default: null },
});

const emit = defineEmits(["topAnchorDismissed"]);

function handleClose() {
  if (props.placement === "top_anchor") emit("topAnchorDismissed");
}
</script>

<template>
  <DismissibleAd
    v-if="ad"
    :image-url="ad.imageUrl"
    :partner-url="adHref(ad.id, locale)"
    :label="t(locale, 'ad_placeholder')"
    :close-label="t(locale, 'ad_close')"
    :wrapper-class-name="CONFIG[placement].wrapperClassName"
    :img-class-name="CONFIG[placement].imgClassName"
    :label-style="CONFIG[placement].labelStyle"
    :on-close-callback="handleClose"
  />
</template>
