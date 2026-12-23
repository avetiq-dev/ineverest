<script setup>
import { computed, onMounted, ref } from "vue";
import { api } from "../lib/api.js";
import { AD_COUNTRIES, countryFlag } from "../lib/content.js";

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

const CATEGORIES = [
  { value: "casino", label: "Casino" },
  { value: "other", label: "Other (non-casino)" },
];

function findOption(ad) {
  return PLACEMENTS.find((p) => p.dbPlacement === ad.placement && p.ratio === ad.aspectRatio);
}

const ads = ref([]);
const imageUrl = ref("");
const partnerUrl = ref("");
const placementValue = ref(PLACEMENTS[0].value);
const categoryValue = ref(CATEGORIES[0].value);
const error = ref("");
const uploading = ref(false);

// Countries panel on an ad card: which ad is open and the draft selection.
const countriesOpenId = ref(null);
const countriesDraft = ref([]);
// Per-country destination URL drafts: { MX: "https://..." }. Empty = use the
// ad's default partner URL.
const countryUrlsDraft = ref({});
const countriesSaving = ref(false);
const countriesError = ref("");

function toggleCountries(ad) {
  if (countriesOpenId.value === ad.id) {
    countriesOpenId.value = null;
    return;
  }
  countriesOpenId.value = ad.id;
  countriesDraft.value = [...(ad.countries || [])];
  countryUrlsDraft.value = { ...(ad.countryUrls || {}) };
  countriesError.value = "";
}

async function saveCountries(ad) {
  countriesSaving.value = true;
  countriesError.value = "";
  try {
    // Only keep URLs for countries that are still checked.
    const countryUrls = {};
    for (const code of countriesDraft.value) {
      const url = (countryUrlsDraft.value[code] || "").trim();
      if (url) countryUrls[code] = url;
    }
    await api.updateAd(ad.id, { ...ad, countries: countriesDraft.value, countryUrls });
    countriesOpenId.value = null;
    await load();
  } catch (e) {
    countriesError.value = e.message || "Failed to save countries";
  } finally {
    countriesSaving.value = false;
  }
}

const editingId = ref(null);
const editImageUrl = ref("");
const editPartnerUrl = ref("");
const editCategory = ref(CATEGORIES[0].value);
const editUploading = ref(false);
const editError = ref("");
const editSaving = ref(false);

const selected = computed(() => PLACEMENTS.find((p) => p.value === placementValue.value));

async function load() {
  ads.value = await api.getAds();
}

onMounted(load);

async function handleCreate() {
  error.value = "";
  if (!imageUrl.value) {
    error.value = "Please upload an image file";
    return;
  }
  try {
    await api.createAd({
      imageUrl: imageUrl.value,
      partnerUrl: partnerUrl.value,
      placement: selected.value.dbPlacement,
      aspectRatio: selected.value.ratio,
      category: categoryValue.value,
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

function startEdit(ad) {
  editingId.value = ad.id;
  editImageUrl.value = ad.imageUrl;
  editPartnerUrl.value = ad.partnerUrl;
  editCategory.value = ad.category || CATEGORIES[0].value;
  editError.value = "";
}

function cancelEdit() {
  editingId.value = null;
}

async function handleEditFileSelected(e) {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  editError.value = "";
  editUploading.value = true;
  try {
    const data = await api.uploadAdImage(file);
    editImageUrl.value = data.imageUrl;
  } catch (err) {
    editError.value = err.message || "Failed to upload image";
  } finally {
    editUploading.value = false;
  }
}

async function handleSaveEdit(ad) {
  editError.value = "";
  if (!editImageUrl.value) {
    editError.value = "Please upload an image file";
    return;
  }
  if (!editPartnerUrl.value) {
    editError.value = "Please set a partner URL";
    return;
  }
  editSaving.value = true;
  try {
    await api.updateAd(ad.id, {
      ...ad,
      imageUrl: editImageUrl.value,
      partnerUrl: editPartnerUrl.value,
      category: editCategory.value,
    });
    editingId.value = null;
    await load();
  } catch (e) {
    editError.value = e.message || "Failed to save changes";
  } finally {
    editSaving.value = false;
  }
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

// The oldest active ad of a placement is the fallback shown to whitelisted
// countries that have no ad of their own (mirrors server/src/lib/adSelect.js).
function isFallback(ad) {
  const group = ads.value.filter((a) => a.active && a.placement === ad.placement && a.aspectRatio === ad.aspectRatio);
  if (!group.length) return false;
  const first = group.reduce((m, a) => (new Date(a.createdAt) < new Date(m.createdAt) ? a : m));
  return first.id === ad.id;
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
      aspect ratio is set automatically based on the placement. After adding an ad, open its "Countries" panel and tick the countries it should be shown in. A whitelisted country that no ad is assigned to sees the first ad created for that placement (marked Fallback).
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
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-slate-600">Category</label>
          <select class="border border-slate-300 rounded-md px-2 py-1.5 text-sm" v-model="categoryValue">
            <option v-for="c in CATEGORIES" :key="c.value" :value="c.value">{{ c.label }}</option>
          </select>
          <p class="text-[11px] text-slate-400">Non-casino ads are shown instead of casino ads to blacklisted IPs (see Settings)</p>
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
          <label class="shrink-0 text-xs font-semibold text-indigo-600 border border-indigo-200 rounded-md px-3 py-1.5 cursor-pointer hover:bg-indigo-50">
            {{ uploading ? "Uploading..." : imageUrl ? "Change file" : "Upload file" }}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              class="hidden"
              @change="handleFileSelected"
              :disabled="uploading"
            />
          </label>
          <span class="text-xs text-slate-500 truncate">{{ imageUrl || "No file selected" }}</span>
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
          <template v-for="ad in groupFor(p)" :key="ad.id">
          <div v-if="editingId === ad.id" class="bg-white rounded-xl border border-indigo-200 p-4 flex flex-col gap-3">
            <div class="flex flex-col gap-1">
              <label class="text-xs font-medium text-slate-600">Image</label>
              <div class="flex items-center gap-2">
                <label class="shrink-0 text-xs font-semibold text-indigo-600 border border-indigo-200 rounded-md px-3 py-1.5 cursor-pointer hover:bg-indigo-50">
                  {{ editUploading ? "Uploading..." : "Change file" }}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    class="hidden"
                    @change="handleEditFileSelected"
                    :disabled="editUploading"
                  />
                </label>
              </div>
              <div v-if="editImageUrl" class="mt-1 h-20 w-fit rounded-md overflow-hidden border border-slate-200 bg-slate-50">
                <img :src="editImageUrl" alt="" class="h-full w-auto object-contain" />
              </div>
            </div>
            <div class="flex flex-col gap-1">
              <label class="text-xs font-medium text-slate-600">Partner URL</label>
              <input
                class="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
                v-model="editPartnerUrl"
                placeholder="https://partner-site.com"
              />
            </div>
            <div class="flex flex-col gap-1">
              <label class="text-xs font-medium text-slate-600">Category</label>
              <select class="border border-slate-300 rounded-md px-2 py-1.5 text-sm" v-model="editCategory">
                <option v-for="c in CATEGORIES" :key="c.value" :value="c.value">{{ c.label }}</option>
              </select>
            </div>
            <p v-if="editError" class="text-sm text-red-600">{{ editError }}</p>
            <div class="flex items-center gap-3">
              <button
                @click="handleSaveEdit(ad)"
                :disabled="editSaving || editUploading"
                class="text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-md px-3 py-1.5"
              >
                {{ editSaving ? "Saving..." : "Save" }}
              </button>
              <button @click="cancelEdit" class="text-sm text-slate-500 hover:underline">Cancel</button>
            </div>
          </div>
          <div v-else class="bg-white rounded-xl border border-slate-200 p-4 flex flex-col gap-3">
            <div class="w-full h-32 rounded-md overflow-hidden bg-slate-100 flex items-center justify-center">
              <img :src="ad.imageUrl" alt="" class="max-w-full max-h-full object-contain" />
            </div>
            <div class="text-xs text-slate-500 break-all">{{ ad.partnerUrl }}</div>
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold uppercase tracking-wide text-slate-400">
                {{ findOption(ad)?.ratioLabel || ad.aspectRatio }}
              </span>
              <div class="flex items-center gap-1.5">
                <span
                  class="text-xs font-semibold px-2 py-0.5 rounded-full"
                  :class="ad.countries?.length ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'"
                >
                  {{ ad.countries?.length ? ad.countries.length + " countries" : "No countries" }}
                </span>
                <span
                  v-if="isFallback(ad)"
                  class="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700"
                  title="Shown to whitelisted countries that have no ad of their own"
                >
                  Fallback
                </span>
                <span
                  v-if="ad.category && ad.category !== 'casino'"
                  class="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700"
                >
                  {{ CATEGORIES.find((c) => c.value === ad.category)?.label || ad.category }}
                </span>
                <span
                  class="text-xs font-semibold px-2 py-0.5 rounded-full"
                  :class="ad.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'"
                >
                  {{ ad.active ? "Active" : "Inactive" }}
                </span>
              </div>
            </div>
            <div class="flex items-center gap-3">
              <button @click="toggleCountries(ad)" class="text-sm text-indigo-600 hover:underline">
                {{ countriesOpenId === ad.id ? "Hide countries" : "Countries" }}
              </button>
              <button @click="startEdit(ad)" class="text-sm text-indigo-600 hover:underline">Edit</button>
              <button @click="handleToggleActive(ad)" class="text-sm text-indigo-600 hover:underline">
                {{ ad.active ? "Deactivate" : "Activate" }}
              </button>
              <button @click="handleDelete(ad.id)" class="text-sm text-red-600 hover:underline">Delete</button>
            </div>
            <div v-if="countriesOpenId === ad.id" class="flex flex-col gap-2 border-t border-slate-100 pt-3">
              <div class="flex items-center justify-between">
                <span class="text-xs font-medium text-slate-600">Show this ad in ({{ countriesDraft.length }} selected)</span>
                <div class="flex items-center gap-3 text-xs">
                  <button type="button" @click="countriesDraft = AD_COUNTRIES.map((c) => c.code)" class="text-indigo-600 hover:underline">Select all</button>
                  <button type="button" @click="countriesDraft = []" class="text-indigo-600 hover:underline">Clear</button>
                </div>
              </div>
              <div class="grid grid-cols-2 gap-x-2 gap-y-1 max-h-56 overflow-y-auto border border-slate-200 rounded-md p-2">
                <label v-for="c in AD_COUNTRIES" :key="c.code" class="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                  <input type="checkbox" :value="c.code" v-model="countriesDraft" class="accent-indigo-600" />
                  <span>{{ countryFlag(c.code) }} {{ c.name }}</span>
                </label>
              </div>
              <div v-if="countriesDraft.length" class="flex flex-col gap-1.5">
                <span class="text-xs font-medium text-slate-600">Destination URL per country (empty = default URL)</span>
                <div class="flex flex-col gap-1.5 max-h-56 overflow-y-auto">
                  <div v-for="code in countriesDraft" :key="code" class="flex items-center gap-2">
                    <span class="text-xs text-slate-700 w-10 shrink-0">{{ countryFlag(code) }} {{ code }}</span>
                    <input
                      v-model="countryUrlsDraft[code]"
                      type="url"
                      :placeholder="ad.partnerUrl"
                      class="flex-1 min-w-0 border border-slate-300 rounded-md px-2 py-1 text-xs"
                    />
                  </div>
                </div>
              </div>
              <p v-if="countriesError" class="text-sm text-red-600">{{ countriesError }}</p>
              <div class="flex items-center gap-3">
                <button
                  type="button"
                  @click="saveCountries(ad)"
                  :disabled="countriesSaving"
                  class="text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-md px-3 py-1.5"
                >
                  {{ countriesSaving ? "Saving..." : "Save countries" }}
                </button>
                <button type="button" @click="countriesOpenId = null" class="text-sm text-slate-500 hover:underline">Cancel</button>
              </div>
            </div>
          </div>
          </template>
        </div>
      </div>
    </template>
  </div>
</template>
