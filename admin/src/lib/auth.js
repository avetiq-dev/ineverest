import { reactive } from "vue";
import { api } from "./api.js";

export const authState = reactive({
  checked: false,
  authenticated: false,
});

export async function checkAuth() {
  try {
    await api.me();
    authState.authenticated = true;
  } catch {
    authState.authenticated = false;
  } finally {
    authState.checked = true;
  }
  return authState.authenticated;
}
