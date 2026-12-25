<script setup>
import { ref, watch } from "vue";
import { useRoute } from "vue-router";
import { api } from "../lib/api.js";
import { authState, switchTenant } from "../lib/auth.js";
import { adminHref } from "../lib/url.js";

const groups = [
  {
    title: "Reports",
    links: [
      { to: "/", label: "Dashboard", icon: "M3 13h4v8H3zM10 3h4v18h-4zM17 9h4v12h-4z" },
      { to: "/quality", label: "Traffic quality", icon: "M12 3l2.5 5.5L20 9.3l-4 4 1 5.7-5-2.8L7 19l1-5.7-4-4 5.5-.8z" },
      { to: "/bots", label: "Bots & crawlers", icon: "M12 2v3M5 9h14a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2zM8.5 14h.01M15.5 14h.01M9 19v2M15 19v2" },
      { to: "/clicks", label: "Ad clicks", icon: "M9 9l10 4-4.5 1.5L13 19zM5 3l1.5 4M2 8l4 1M9 3.5L8 7" },
    ],
  },
  {
    title: "Content",
    links: [
      { to: "/articles", label: "Articles", icon: "M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7" },
      { to: "/categories", label: "Article categories", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
      { to: "/quizzes", label: "Quizzes", icon: "M9 9a3 3 0 115 2c-1 .8-2 1.2-2 2.5M12 17h.01M4 4h16v16H4z" },
      { to: "/quiz-categories", label: "Quiz categories", icon: "M4 6h16M4 12h16M4 18h10M18 16v4M16 18h4" },
    ],
  },
  {
    title: "Monetization",
    links: [{ to: "/ads", label: "Ads", icon: "M3 11l14-6v14L3 13zM7 14v5h3v-4" }],
  },
  {
    title: "System",
    links: [{ to: "/settings", label: "Settings", icon: "M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" }],
  },
];

const route = useRoute();
const open = ref(false);

function isActive(to) {
  return to === "/" ? route.path === to : route.path === to || route.path.startsWith(`${to}/`);
}
watch(() => route.path, () => (open.value = false));

async function handleLogout() {
  await api.logout().catch(() => {});
  window.location.href = adminHref("/login");
}

// Tenant data is scoped server-side by the signed session, so after
// switching we do a full reload rather than invalidating every page's
// cached fetch individually.
async function handleTenantChange(event) {
  await switchTenant(event.target.value);
  window.location.href = adminHref("/");
}
</script>

<template>
  <!-- Mobile top bar -->
  <header class="lg:hidden sticky top-0 z-40 flex items-center justify-between bg-slate-900 text-white px-4 py-2.5">
    <img src="/logo.png" alt="InEverest" class="h-8 w-auto" />
    <button
      type="button"
      @click="open = !open"
      :aria-expanded="open"
      :aria-label="open ? 'Close menu' : 'Open menu'"
      class="inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-slate-800"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path v-if="open" d="M6 6l12 12M18 6L6 18" />
        <path v-else d="M4 7h16M4 12h16M4 17h16" />
      </svg>
    </button>
  </header>
  <div v-if="open" class="lg:hidden fixed inset-0 z-30 bg-slate-900/60" @click="open = false"></div>

  <aside
    class="fixed z-40 lg:z-20 inset-y-0 left-0 w-64 bg-slate-900 text-slate-200 flex flex-col transition-transform duration-200 lg:translate-x-0 max-lg:top-[52px]"
    :class="open ? 'translate-x-0' : 'max-lg:-translate-x-full'"
  >
    <div class="hidden lg:flex items-center px-5 h-20 border-b border-slate-800">
      <img src="/logo.png" alt="InEverest" class="h-12 w-auto" />
    </div>
    <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      <div v-for="g in groups" :key="g.title">
        <p class="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{{ g.title }}</p>
        <a
          v-for="l in g.links"
          :key="l.to"
          :href="adminHref(l.to)"
          class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors"
          :class="isActive(l.to) ? 'bg-slate-800 text-white font-medium' : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'"
          :aria-current="isActive(l.to) ? 'page' : undefined"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" :class="isActive(l.to) ? 'text-indigo-400' : 'text-slate-500'">
            <path :d="l.icon" />
          </svg>
          {{ l.label }}
        </a>
      </div>
    </nav>
    <div class="border-t border-slate-800 p-3 space-y-2">
      <select
        v-if="authState.tenants.length > 1"
        :value="authState.tenant"
        @change="handleTenantChange"
        aria-label="Site"
        class="w-full text-sm bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-2"
      >
        <option v-for="t in authState.tenants" :key="t.key" :value="t.key">{{ t.label }}</option>
      </select>
      <p v-else-if="authState.tenants.length" class="px-2 text-xs text-slate-400 truncate">{{ authState.tenants[0].label }}</p>
      <button @click="handleLogout" class="w-full text-sm text-left px-3 py-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white">
        Log out
      </button>
    </div>
  </aside>
</template>
