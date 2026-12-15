<script setup>
import { onMounted, ref } from "vue";
import { api } from "../lib/api.js";

const rewardedDelaySeconds = ref(5);
const rewardedScrollPercent = ref(50);
const loading = ref(true);
const saving = ref(false);
const error = ref("");
const saved = ref(false);

onMounted(async () => {
  const data = await api.getSettings();
  rewardedDelaySeconds.value = data.rewardedDelaySeconds;
  rewardedScrollPercent.value = data.rewardedScrollPercent;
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
