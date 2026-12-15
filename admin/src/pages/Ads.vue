<script setup>
import { computed, onMounted, ref } from "vue";
import { api } from "../lib/api.js";

const PLACEMENTS = [
  {
    value: "in_content",
    label: "In content",
    hint: "Shown inside article/home/category pages, and between paragraphs",
    dbPlacement: "in_content",
    ratio: "banner_wide",
    ratioLabel: "768:192",
    sizeHint: "768×192 px",
  },
  {
    value: "top_anchor",
    label: "Top anchor",
    hint: "Sticky bar fixed to the top of every page",
    dbPlacement: "top_anchor",
    ratio: "banner_thin",
    ratioLabel: "768:112",
    sizeHint: "768×112 px",
  },
  {
    value: "bottom_anchor",
    label: "Bottom anchor",
    hint: "Sticky bar fixed to the bottom of every page",
    dbPlacement: "bottom_anchor",
    ratio: "banner_wide",
    ratioLabel: "768:192",
    sizeHint: "768×192 px",
  },
  {
    value: "left_sidebar",
    label: "Left sidebar",
    hint: "Fixed beside content, desktop/tablet only",
    dbPlacement: "left_sidebar",
    ratio: "portrait",
    ratioLabel: "9:16",
    sizeHint: "e.g. 1080×1920 px",
  },
  {
    value: "right_sidebar",
    label: "Right sidebar",
    hint: "Fixed beside content, desktop/tablet only",
    dbPlacement: "right_sidebar",
    ratio: "portrait",
    ratioLabel: "9:16",
    sizeHint: "e.g. 1080×1920 px",
  },
  {
    value: "full_page",
    label: "Full page",
    hint: "Full-screen overlay, shown once per visitor session",
    dbPlacement: "full_page",
    ratio: "portrait",
    ratioLabel: "9:16",
    sizeHint: "e.g. 1080×1920 px",
  },
  {
    value: "rewarded",
    label: "Rewarded",
    hint: "Full-screen overlay, close button delayed ~5s, once per session",
    dbPlacement: "rewarded",
    ratio: "portrait",
    ratioLabel: "9:16",
    sizeHint: "e.g. 1080×1920 px",
  },
];

function findOption(ad) {
  return PLACEMENTS.find((p) => p.dbPlacement === ad.placement && p.ratio === ad.aspectRatio);
}

const ads = ref([]);
const imageUrl = ref("");
const partnerUrl = ref("");
const placementValue = ref(PLACEMENTS[0].value);
const error = ref("");
const uploading = ref(false);

const selected = computed(() => PLACEMENTS.find((p) => p.value === placementValue.value));

async function load() {
  ads.value = await api.getAds();
}

onMounted(load);

async function handleCreate() {
  error.value = "";
  try {
    await api.createAd({
      imageUrl: imageUrl.value,
      partnerUrl: partnerUrl.value,
      placement: selected.value.dbPlacement,
      aspectRatio: selected.value.ratio,
      active: true,
    });
    imageUrl.value = "";
    partnerUrl.value = "";
    await load();
  } catch (e) {
    error.value = e.message || "Failed to create ad";
  }
}

async function handleFileSelected(e) {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  error.value = "";
  uploading.value = true;
  try {
    const data = await api.uploadAdImage(file);
    imageUrl.value = data.imageUrl;
  } catch (err) {
    error.value = err.message || "Failed to upload image";
  } finally {
    uploading.value = false;
  }
}

async function handleToggleActive(ad) {
  await api.updateAd(ad.id, { ...ad, active: !ad.active });
  await load();
}

async function handleDelete(id) {
  if (!confirm("Delete this ad?")) return;
  try {
    await api.deleteAd(id);
    await load();
  } catch (e) {
    alert(e.message || "Failed to delete");
  }
}

function groupFor(p) {
  return ads.value.filter((a) => a.placement === p.dbPlacement && a.aspectRatio === p.ratio);
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <h1 class="text-2xl font-bold text-slate-900">Ads</h1>
    <p class="text-sm text-slate-500">
      Pick a placement, upload a matching image, set the partner link, and activate it. The
      aspect ratio is set automatically based on the placement. Active ads are shown randomly
      in matching slots across the site and link out to the partner URL.
    </p>

    <form @submit.prevent="handleCreate" class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-4">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-slate-600">Placement</label>
          <select class="border border-slate-300 rounded-md px-2 py-1.5 text-sm" v-model="placementValue">
            <option v-for="p in PLACEMENTS" :key="p.value" :value="p.value">{{ p.label }}</option>
          </select>
          <p class="text-[11px] text-slate-400">{{ selected.hint }}</p>
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-slate-600">Partner URL</label>
          <input
            class="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
            v-model="partnerUrl"
            placeholder="https://partner-site.com"
            required
          />
        </div>
      </div>

      <div class="flex flex-col gap-1">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <label class="text-xs font-medium text-slate-600">Image</label>
          <span class="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 rounded-full px-2.5 py-0.5">
            Required size: {{ selected.ratioLabel }} &middot; {{ selected.sizeHint }}
          </span>
        </div>
        <div class="flex items-center gap-2">
          <input
            class="min-w-0 flex-1 border border-slate-300 rounded-md px-2 py-1.5 text-sm"
            v-model="imageUrl"
            placeholder="https://... or upload a file"
            required
          />
          <label class="shrink-0 text-xs font-semibold text-indigo-600 border border-indigo-200 rounded-md px-3 py-1.5 cursor-pointer hover:bg-indigo-50">
            {{ uploading ? "Uploading..." : "Upload" }}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              class="hidden"
              @change="handleFileSelected"
              :disabled="uploading"
            />
          </label>
        </div>
        <div v-if="imageUrl" class="mt-1 h-20 w-fit rounded-md overflow-hidden border border-slate-200 bg-slate-50">
          <img :src="imageUrl" alt="" class="h-full w-auto object-contain" />
        </div>
      </div>

      <button type="submit" class="bg-indigo-600 text-white rounded-md py-2 text-sm font-semibold hover:bg-indigo-700">
        Add ad
      </button>
    </form>
    <p v-if="error" class="text-sm text-red-600">{{ error }}</p>

    <template v-for="p in PLACEMENTS" :key="p.value">
      <div v-if="groupFor(p).length > 0" class="flex flex-col gap-3">
        <h2 class="text-sm font-semibold text-slate-700 uppercase tracking-wide">
          {{ p.label }} <span class="text-slate-400 normal-case">({{ p.ratioLabel }})</span>
        </h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div v-for="ad in groupFor(p)" :key="ad.id" class="bg-white rounded-xl border border-slate-200 p-4 flex flex-col gap-3">
            <div class="w-full h-32 rounded-md overflow-hidden bg-slate-100 flex items-center justify-center">
              <img :src="ad.imageUrl" alt="" class="max-w-full max-h-full object-contain" />
            </div>
            <div class="text-xs text-slate-500 break-all">{{ ad.partnerUrl }}</div>
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold uppercase tracking-wide text-slate-400">
                {{ findOption(ad)?.ratioLabel || ad.aspectRatio }}
              </span>
              <span
                class="text-xs font-semibold px-2 py-0.5 rounded-full"
                :class="ad.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'"
              >
                {{ ad.active ? "Active" : "Inactive" }}
              </span>
            </div>
            <div class="flex items-center gap-3">
              <button @click="handleToggleActive(ad)" class="text-sm text-indigo-600 hover:underline">
                {{ ad.active ? "Deactivate" : "Activate" }}
              </button>
              <button @click="handleDelete(ad.id)" class="text-sm text-red-600 hover:underline">Delete</button>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
