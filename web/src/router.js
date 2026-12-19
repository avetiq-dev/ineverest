import { createRouter, createWebHistory } from "vue-router";

// History mode (not hash mode): nginx on the droplet serves this as a static
// SPA with a `try_files $uri /index.html;` fallback, so clean URLs like
// /article/foo work on refresh/direct-link without a # in the URL. There is
// no locale segment in the URL — the active locale is auto-detected from the
// visitor's IP (or overridden client-side), see src/i18n/index.js.
const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/go/:adId", name: "go", component: () => import("./pages/GoBridgePage.vue") },
    {
      path: "/",
      component: () => import("./pages/LocaleLayout.vue"),
      children: [
        { path: "", name: "home", component: () => import("./pages/HomePage.vue") },
        { path: "category/:slug", name: "category", component: () => import("./pages/CategoryPage.vue") },
        { path: "article/:slug", name: "article", component: () => import("./pages/ArticlePage.vue") },
        { path: "privacy", name: "privacy", component: () => import("./pages/PrivacyPage.vue") },
      ],
    },
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
});

export default router;
