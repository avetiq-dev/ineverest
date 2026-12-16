<script setup>
import { ref, watch } from "vue";
import { useImageReady } from "../../lib/useImageReady";
import { handleAdClick } from "../../lib/adLink";

const props = defineProps({
  imageUrl: { type: String, required: true },
  partnerUrl: { type: String, required: true },
  label: { type: String, required: true },
  closeLabel: { type: String, required: true },
  wrapperClassName: { type: String, required: true },
  imgClassName: { type: String, required: true },
  labelStyle: { type: String, default: "above" },
  onCloseCallback: { type: Function, default: undefined },
});

const visible = ref(true);
const { status, onImgRef, onLoad, onError } = useImageReady();

// An ad whose image fails to load is treated as dismissed, so the layout
// (e.g. the space reserved under the top anchor) collapses.
watch(status, (s) => {
  if (s === "error") props.onCloseCallback?.();
});

function dismiss() {
  visible.value = false;
  props.onCloseCallback?.();
}
</script>

<template>
  <div
    v-if="visible && status !== 'error'"
    :class="`${wrapperClassName} transition-opacity duration-300 ${status === 'ready' ? 'opacity-100' : 'opacity-0 pointer-events-none'}`"
    :aria-hidden="status !== 'ready'"
  >
    <div class="relative inline-flex flex-col gap-1">
      <span v-if="labelStyle === 'above'" class="self-start text-[10px] font-semibold uppercase tracking-widest text-slate-400">
        {{ label }}
      </span>
      <div class="relative inline-block">
        <button
          @click="dismiss"
          :aria-label="closeLabel"
          class="absolute -top-2 -right-2 z-10 flex items-center justify-center w-5 h-5 rounded-full bg-slate-800 text-white text-xs leading-none shadow hover:bg-slate-700"
        >
          ×
        </button>
        <span
          v-if="labelStyle === 'badge'"
          class="absolute top-1 left-1 z-10 px-1.5 py-0.5 rounded bg-slate-900/70 text-white text-[9px] font-semibold uppercase tracking-widest"
        >
          {{ label }}
        </span>
        <a :href="partnerUrl" @click="(e) => handleAdClick(e, partnerUrl)" rel="sponsored noopener noreferrer" target="_blank" class="block">
          <img :ref="onImgRef" @load="onLoad" @error="onError" :src="imageUrl" alt="" :class="imgClassName" />
        </a>
      </div>
    </div>
  </div>
</template>
