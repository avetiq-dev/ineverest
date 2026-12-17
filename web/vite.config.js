import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    proxy: {
      "/uploads": { target: "http://localhost:4000", changeOrigin: false },
      "/api": { target: "http://localhost:4000", changeOrigin: false },
      "/sitemap.xml": { target: "http://localhost:4000", changeOrigin: false },
    },
  },
});
