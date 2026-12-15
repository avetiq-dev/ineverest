<script setup>
import { computed } from "vue";
import { useRoute } from "vue-router";
import AdminNav from "./components/AdminNav.vue";

const route = useRoute();
const showNav = computed(() => route.name !== "login");
</script>

<template>
  <div class="min-h-screen bg-slate-100 max-sm:[&_input]:text-base max-sm:[&_select]:text-base max-sm:[&_textarea]:text-base">
    <AdminNav v-if="showNav" />
    <main v-if="showNav" class="max-w-6xl mx-auto px-3 sm:px-4 py-5 sm:py-8">
      <router-view />
    </main>
    <router-view v-else />
  </div>
</template>
