import { createApp } from "vue";
import App from "./App.vue";
import router from "./router";
import { loadSiteConfig } from "./i18n";
import "./style.css";

// Locale/siteUrl config is tenant-specific (resolved server-side from the
// Host header), so it must be fetched before the router's locale guards run.
loadSiteConfig().finally(() => {
  createApp(App).use(router).mount("#app");
});
