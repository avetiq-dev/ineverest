<script setup>
import { ref } from "vue";
import { useRouter } from "vue-router";
import { api } from "../lib/api.js";
import { authState } from "../lib/auth.js";

const username = ref("");
const password = ref("");
const error = ref("");
const loading = ref(false);
const router = useRouter();

async function handleSubmit() {
  error.value = "";
  loading.value = true;
  try {
    await api.login(username.value, password.value);
    authState.authenticated = true;
    authState.checked = true;
    router.push("/");
  } catch {
    error.value = "Invalid username or password";
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center bg-slate-100 px-4">
    <form
      @submit.prevent="handleSubmit"
      class="bg-white rounded-xl shadow-md p-6 sm:p-8 w-full max-w-sm flex flex-col gap-4"
    >
      <h1 class="text-xl font-bold text-slate-900 text-center">Admin Login</h1>
      <div class="flex flex-col gap-1">
        <label class="text-sm font-medium text-slate-700">Username</label>
        <input
          class="border border-slate-300 rounded-md px-3 py-2 text-sm"
          v-model="username"
          required
        />
      </div>
      <div class="flex flex-col gap-1">
        <label class="text-sm font-medium text-slate-700">Password</label>
        <input
          type="password"
          class="border border-slate-300 rounded-md px-3 py-2 text-sm"
          v-model="password"
          required
        />
      </div>
      <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
      <button
        type="submit"
        :disabled="loading"
        class="bg-indigo-600 text-white rounded-md py-2 text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50"
      >
        {{ loading ? "..." : "Log in" }}
      </button>
    </form>
  </div>
</template>
