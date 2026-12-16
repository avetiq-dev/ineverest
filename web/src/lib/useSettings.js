import { reactive } from "vue";
import { getSettings } from "./api";

const state = reactive({
  rewardedDelaySeconds: 5,
  rewardedScrollPercent: 50,
  rewardedRepeatEnabled: false,
  rewardedRepeatSeconds: 30,
  loaded: false,
});

let loadPromise = null;

export function useSettings() {
  if (!loadPromise) {
    loadPromise = getSettings()
      .then((data) => {
        if (data) Object.assign(state, data);
      })
      .catch(() => {})
      .finally(() => {
        state.loaded = true;
      });
  }
  return state;
}
