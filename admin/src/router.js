import { createRouter, createWebHistory } from "vue-router";
import { authState, checkAuth } from "./lib/auth.js";

const routes = [
  { path: "/login", name: "login", component: () => import("./pages/Login.vue"), meta: { public: true } },
  { path: "/", name: "dashboard", component: () => import("./pages/Dashboard.vue") },
  { path: "/quality", name: "quality", component: () => import("./pages/Quality.vue") },
  { path: "/bots", name: "bots", component: () => import("./pages/Bots.vue") },
  { path: "/clicks", name: "clicks", component: () => import("./pages/Clicks.vue") },
  { path: "/articles", name: "articles", component: () => import("./pages/Articles.vue") },
  { path: "/articles/new", name: "article-new", component: () => import("./pages/ArticleEdit.vue") },
  { path: "/articles/:id", name: "article-edit", component: () => import("./pages/ArticleEdit.vue"), props: true },
  { path: "/quizzes", name: "quizzes", component: () => import("./pages/Quizzes.vue") },
  { path: "/quizzes/new", name: "quiz-new", component: () => import("./pages/QuizEdit.vue") },
  { path: "/quizzes/:id", name: "quiz-edit", component: () => import("./pages/QuizEdit.vue"), props: true },
  { path: "/quiz-categories", name: "quiz-categories", component: () => import("./pages/QuizCategories.vue") },
  { path: "/categories", name: "categories", component: () => import("./pages/Categories.vue") },
  { path: "/ads", name: "ads", component: () => import("./pages/Ads.vue") },
  { path: "/settings", name: "settings", component: () => import("./pages/Settings.vue") },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.VITE_BASE_PATH || "/"),
  routes,
});

router.beforeEach(async (to) => {
  if (to.meta.public) {
    return true;
  }
  const ok = authState.checked ? authState.authenticated : await checkAuth();
  if (!ok) {
    return { name: "login" };
  }
  return true;
});

export default router;
