import { reactive } from "vue";
import { api } from "./api.js";

export const authState = reactive({
  checked: false,
  authenticated: false,
  tenant: null,
  tenants: [],
  locales: ["hy", "ru", "en"],
});

export async function checkAuth() {
  try {
    const me = await api.me();
    authState.authenticated = true;
    authState.tenant = me.tenant;
    authState.tenants = me.tenants;
    authState.locales = me.locales;
  } catch {
    authState.authenticated = false;
    authState.tenant = null;
    authState.tenants = [];
  } finally {
    authState.checked = true;
  }
  return authState.authenticated;
}

// The server is the source of truth for which tenant the session is
// scoped to (signed into the session cookie) — this just asks it to
// switch, then refreshes authState from the new /me response.
export async function switchTenant(tenant) {
  await api.switchTenant(tenant);
  return checkAuth();
}
