<script setup>
import { onMounted, ref } from "vue";
import { api } from "../lib/api.js";

const rewardedDelaySeconds = ref(5);
const rewardedScrollPercent = ref(50);
const rewardedRepeatEnabled = ref(false);
const rewardedRepeatSeconds = ref(30);
const loading = ref(true);
const saving = ref(false);
const error = ref("");
const saved = ref(false);

onMounted(async () => {
  const data = await api.getSettings();
  rewardedDelaySeconds.value = data.rewardedDelaySeconds;
  rewardedScrollPercent.value = data.rewardedScrollPercent;
  rewardedRepeatEnabled.value = !!data.rewardedRepeatEnabled;
  rewardedRepeatSeconds.value = data.rewardedRepeatSeconds;
  loading.value = false;
});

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
    });
    saved.value = true;
  } catch (e) {
    error.value = e.message || "Failed to save settings";
  } finally {
    saving.value = false;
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
  </div>
</template>
