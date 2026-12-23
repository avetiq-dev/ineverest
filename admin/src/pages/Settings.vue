<script setup>
import { onMounted, ref } from "vue";
import { api } from "../lib/api.js";
import { AD_COUNTRIES, countryFlag } from "../lib/content.js";

const rewardedDelaySeconds = ref(5);
const rewardedScrollPercent = ref(50);
const rewardedRepeatEnabled = ref(false);
const rewardedRepeatSeconds = ref(30);
const blacklistedIpList = ref([]);
const ipInput = ref("");
const adCountryList = ref([]);
const loading = ref(true);
const saving = ref(false);
const error = ref("");
const saved = ref(false);
const clearing = ref(false);
const clearError = ref("");
const cleared = ref(false);

onMounted(async () => {
  const data = await api.getSettings();
  rewardedDelaySeconds.value = data.rewardedDelaySeconds;
  rewardedScrollPercent.value = data.rewardedScrollPercent;
  rewardedRepeatEnabled.value = !!data.rewardedRepeatEnabled;
  rewardedRepeatSeconds.value = data.rewardedRepeatSeconds;
  blacklistedIpList.value = (data.blacklistedIps || "")
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
  adCountryList.value = (data.adCountries || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  loading.value = false;
});

function selectAllCountries() {
  adCountryList.value = AD_COUNTRIES.map((c) => c.code);
}

function clearCountries() {
  adCountryList.value = [];
}

function addIp() {
  const val = ipInput.value.trim().replace(/,$/, "");
  ipInput.value = "";
  if (val && !blacklistedIpList.value.includes(val)) {
    blacklistedIpList.value.push(val);
  }
}

function removeIp(i) {
  blacklistedIpList.value.splice(i, 1);
}

function handleIpKeydown(e) {
  if (e.key === "Enter" || e.key === ",") {
    e.preventDefault();
    addIp();
  } else if (e.key === "Backspace" && !ipInput.value && blacklistedIpList.value.length) {
    blacklistedIpList.value.pop();
  }
}

async function handleSave() {
  error.value = "";
  saved.value = false;
  saving.value = true;
  try {
    await api.updateSettings({
      rewardedDelaySeconds: Number(rewardedDelaySeconds.value),
      rewardedScrollPercent: Number(rewardedScrollPercent.value),
      rewardedRepeatEnabled: !!rewardedRepeatEnabled.value,
      rewardedRepeatSeconds: Number(rewardedRepeatSeconds.value),
      blacklistedIps: blacklistedIpList.value.join("\n"),
      adCountries: adCountryList.value.join(","),
    });
    saved.value = true;
  } catch (e) {
    error.value = e.message || "Failed to save settings";
  } finally {
    saving.value = false;
  }
}

async function handleClearReports() {
  if (!confirm("Delete all visit and ad click reports for all time? This cannot be undone.")) return;
  clearError.value = "";
  cleared.value = false;
  clearing.value = true;
  try {
    await api.clearReports();
    cleared.value = true;
  } catch (e) {
    clearError.value = e.message || "Failed to clear reports";
  } finally {
    clearing.value = false;
  }
}
</script>

<template>
  <p v-if="loading" class="text-sm text-slate-500">Loading…</p>
  <div v-else class="flex flex-col gap-6 max-w-xl">
    <div>
      <h1 class="text-2xl font-bold text-slate-900">Settings</h1>
      <p class="text-sm text-slate-500 mt-1">Control when the rewarded ad overlay appears.</p>
    </div>

    <form @submit.prevent="handleSave" class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-4">
      <div class="flex flex-col gap-1">
        <label class="text-xs font-medium text-slate-600">Delay before showing rewarded ad (seconds)</label>
        <input
          type="number"
          min="0"
          class="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
          v-model="rewardedDelaySeconds"
          required
        />
        <p class="text-[11px] text-slate-400">
          The rewarded overlay won't appear until at least this many seconds have passed.
        </p>
      </div>

      <div class="flex flex-col gap-1">
        <label class="text-xs font-medium text-slate-600">Scroll depth required to show rewarded ad (%)</label>
        <input
          type="number"
          min="0"
          max="100"
          class="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
          v-model="rewardedScrollPercent"
          required
        />
        <p class="text-[11px] text-slate-400">
          The rewarded overlay also waits until the visitor has scrolled this far down the page.
        </p>
      </div>

      <div class="flex flex-col gap-1 border-t border-slate-100 pt-4">
        <label class="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
          <input type="checkbox" v-model="rewardedRepeatEnabled" class="accent-indigo-600" />
          Repeat rewarded ad after it's closed
        </label>
        <div v-if="rewardedRepeatEnabled" class="flex flex-col gap-1 mt-2">
          <label class="text-xs font-medium text-slate-600">Show again after (seconds)</label>
          <input
            type="number"
            min="1"
            class="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
            v-model="rewardedRepeatSeconds"
            required
          />
          <p class="text-[11px] text-slate-400">
            Once the rewarded overlay is dismissed, it will reappear (with a random active ad) after this many seconds.
          </p>
        </div>
      </div>

      <div class="flex flex-col gap-1 border-t border-slate-100 pt-4">
        <label class="text-xs font-medium text-slate-600">Blacklisted IPs</label>
        <div class="flex items-start gap-2 border border-slate-300 rounded-md px-2.5 py-2 flex-wrap focus-within:ring-2 focus-within:ring-indigo-100 focus-within:border-indigo-400">
          <svg class="h-4 w-4 text-slate-400 mt-1.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
          </svg>
          <span
            v-for="(ip, i) in blacklistedIpList"
            :key="ip + i"
            class="inline-flex items-center gap-1 bg-slate-100 text-slate-700 text-xs font-mono pl-2.5 pr-1.5 py-1 rounded-full"
          >
            {{ ip }}
            <button
              type="button"
              @click="removeIp(i)"
              class="text-slate-400 hover:text-slate-600 leading-none px-0.5"
            >
              ×
            </button>
          </span>
          <input
            type="text"
            v-model="ipInput"
            @keydown="handleIpKeydown"
            @blur="addIp"
            placeholder="Add IP…"
            class="flex-1 min-w-[100px] text-sm outline-none py-1"
          />
        </div>
        <p class="text-[11px] text-slate-400">
          Visitors from these IPs never see casino ads — a non-casino ad is shown instead (or none, if no non-casino ad is active).
          Press Enter or comma after typing an IP to add it.
        </p>
      </div>

      <div class="flex flex-col gap-2 border-t border-slate-100 pt-4">
        <div class="flex items-center justify-between">
          <label class="text-xs font-medium text-slate-600">
            Countries where ads are shown ({{ adCountryList.length }}/{{ AD_COUNTRIES.length }})
          </label>
          <div class="flex gap-3 text-xs">
            <button type="button" @click="selectAllCountries" class="text-indigo-600 hover:underline">Select all</button>
            <button type="button" @click="clearCountries" class="text-slate-500 hover:underline">Clear</button>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 border border-slate-200 rounded-md p-3 max-h-72 overflow-y-auto">
          <label
            v-for="c in AD_COUNTRIES"
            :key="c.code"
            class="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none"
          >
            <input type="checkbox" :value="c.code" v-model="adCountryList" class="accent-indigo-600" />
            <span>{{ countryFlag(c.code) }} {{ c.name }}</span>
          </label>
        </div>
        <p class="text-[11px] text-slate-400">
          Visitors from the checked countries (detected by IP) see ads. Everyone else sees no ads and no ad placements at all.
          If no country is checked, ads are shown to everyone. Visitors whose country can't be detected get no ads while a list is set.
        </p>
      </div>

      <button
        type="submit"
        :disabled="saving"
        class="bg-indigo-600 text-white rounded-md py-2 text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50"
      >
        {{ saving ? "Saving..." : "Save" }}
      </button>
      <p v-if="saved" class="text-sm text-green-600">Saved.</p>
      <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
    </form>

    <div class="bg-white rounded-xl border border-red-200 p-4 sm:p-5 flex flex-col gap-3">
      <div>
        <h2 class="text-sm font-semibold text-slate-800">Danger zone</h2>
        <p class="text-[11px] text-slate-400 mt-1">
          Permanently deletes all visit and ad click reports for all time. Articles, categories and ads are not affected.
        </p>
      </div>
      <button
        type="button"
        @click="handleClearReports"
        :disabled="clearing"
        class="self-start bg-red-600 text-white rounded-md px-4 py-2 text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
      >
        {{ clearing ? "Clearing..." : "Clear all reports" }}
      </button>
      <p v-if="cleared" class="text-sm text-green-600">All reports cleared.</p>
      <p v-if="clearError" class="text-sm text-red-600">{{ clearError }}</p>
    </div>
  </div>
</template>
