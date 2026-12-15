import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    proxy: {
      "/uploads": "http://localhost:4000",
      "/api": "http://localhost:4000",
      "/sitemap.xml": "http://localhost:4000",
    },
  },
});
