<script setup>
import { useImageReady } from "../../lib/useImageReady";
import { handleAdClick } from "../../lib/adLink";

defineProps({
  href: { type: String, required: true },
  imageUrl: { type: String, required: true },
  label: { type: String, required: true },
  imgClassName: { type: String, required: true },
});

const { status, onImgRef, onLoad, onError } = useImageReady();
</script>

<template>
  <div
    v-if="status !== 'error'"
    :class="`flex flex-col gap-1 transition-opacity duration-300 ${status === 'ready' ? 'opacity-100' : 'opacity-0 pointer-events-none h-0 overflow-hidden'}`"
    :aria-hidden="status !== 'ready'"
  >
    <span class="self-start text-[10px] font-semibold uppercase tracking-widest text-slate-400">
      {{ label }}
    </span>
    <a :href="href" @click="(e) => handleAdClick(e, href)" class="block" rel="sponsored noopener noreferrer" target="_blank">
      <img :ref="onImgRef" @load="onLoad" @error="onError" :src="imageUrl" alt="" :class="imgClassName" />
    </a>
  </div>
</template>
