<script setup>
import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { api } from "../lib/api.js";
import { authState } from "../lib/auth.js";

const links = [
  { to: "/", label: "Dashboard" },
  { to: "/clicks", label: "Ad clicks" },
  { to: "/articles", label: "Articles" },
  { to: "/categories", label: "Categories" },
  { to: "/ads", label: "Ads" },
  { to: "/settings", label: "Settings" },
];

const route = useRoute();
const router = useRouter();
const open = ref(false);

function isActive(to) {
  return to === "/" ? route.path === to : route.path === to || route.path.startsWith(`${to}/`);
}

async function handleLogout() {
  await api.logout().catch(() => {});
  authState.authenticated = false;
  open.value = false;
  router.push("/login");
}
</script>

<template>
  <nav class="sticky top-0 z-40 bg-slate-900 text-white">
    <div class="max-w-6xl mx-auto flex items-center justify-between px-4 py-3">
      <div class="flex items-center gap-4">
        <img src="/logo.png" alt="InEverest" class="h-7 md:h-16 w-auto" />
        <div class="hidden md:flex items-center gap-1">
          <router-link
            v-for="l in links"
            :key="l.to"
            :to="l.to"
            class="text-sm px-2 py-1 rounded-md"
            :class="isActive(l.to) ? 'bg-slate-700' : 'hover:bg-slate-800'"
          >
            {{ l.label }}
          </router-link>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <button
          @click="handleLogout"
          class="hidden md:block text-sm bg-red-600 hover:bg-red-700 px-3 py-1.5 rounded-md"
        >
          Log out
        </button>
        <button
          type="button"
          @click="open = !open"
          :aria-expanded="open"
          :aria-label="open ? 'Close menu' : 'Open menu'"
          class="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-slate-800"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path v-if="open" d="M6 6l12 12M18 6L6 18" />
            <path v-else d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      </div>
    </div>
    <div v-if="open" class="md:hidden border-t border-slate-800 px-4 pb-4 pt-2 flex flex-col gap-1">
      <router-link
        v-for="l in links"
        :key="l.to"
        :to="l.to"
        @click="open = false"
        class="px-3 py-2.5 rounded-md text-sm"
        :class="isActive(l.to) ? 'bg-slate-700' : 'hover:bg-slate-800'"
      >
        {{ l.label }}
      </router-link>
      <button
        @click="handleLogout"
        class="mt-2 text-sm bg-red-600 hover:bg-red-700 px-3 py-2.5 rounded-md text-left"
      >
        Log out
      </button>
    </div>
  </nav>
</template>
