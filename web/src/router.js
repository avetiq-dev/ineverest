import { createRouter, createWebHistory } from "vue-router";
import { getPreferredLocale, isLocale } from "./i18n";

// History mode (not hash mode): nginx on the droplet serves this as a static
// SPA with a `try_files $uri /index.html;` fallback, so clean URLs like
// /ru/article/foo work on refresh/direct-link without a # in the URL.
const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", redirect: () => `/${getPreferredLocale()}` },
    { path: "/go/:adId", name: "go", component: () => import("./pages/GoBridgePage.vue") },
    {
      path: "/:locale",
      component: () => import("./pages/LocaleLayout.vue"),
      beforeEnter: (to, _from, next) => (isLocale(to.params.locale) ? next() : next(`/${getPreferredLocale()}`)),
      children: [
        { path: "", name: "home", component: () => import("./pages/HomePage.vue") },
        { path: "category/:slug", name: "category", component: () => import("./pages/CategoryPage.vue") },
        { path: "article/:slug", name: "article", component: () => import("./pages/ArticlePage.vue") },
        { path: "privacy", name: "privacy", component: () => import("./pages/PrivacyPage.vue") },
      ],
    },
    { path: "/:pathMatch(.*)*", redirect: () => `/${getPreferredLocale()}` },
  ],
});

export default router;
