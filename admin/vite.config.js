import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [vue()],
    base: env.VITE_BASE_PATH || "/",
    server: {
      port: 5174,
      proxy: {
        "/uploads": "http://localhost:4000",
        "/api": "http://localhost:4000",
      },
    },
  };
});
