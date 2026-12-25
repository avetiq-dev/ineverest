const API_BASE = import.meta.env.VITE_API_BASE || "/api";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = "GET", body, headers } = {}) {
  const res = await fetch(`${API_BASE}/admin${path}`, {
    method,
    credentials: "include",
    headers: body instanceof FormData ? headers : { "Content-Type": "application/json", ...headers },
    body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401) {
    const err = new ApiError(401, "Unauthorized");
    throw err;
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    throw new ApiError(res.status, data?.error || "Request failed");
  }

  return data;
}

function qs(params) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") u.set(k, v);
  return u.toString();
}

export const api = {
  login: (username, password) => request("/login", { method: "POST", body: { username, password } }),
  logout: () => request("/logout", { method: "POST" }),
  me: () => request("/me"),
  switchTenant: (tenant) => request("/tenant", { method: "PUT", body: { tenant } }),

  getCategories: () => request("/categories"),
  createCategory: (payload) => request("/categories", { method: "POST", body: payload }),
  updateCategory: (id, payload) => request(`/categories/${id}`, { method: "PUT", body: payload }),
  deleteCategory: (id) => request(`/categories/${id}`, { method: "DELETE" }),

  getArticles: () => request("/articles"),
  getArticle: (id) => request(`/articles/${id}`),
  createArticle: (payload) => request("/articles", { method: "POST", body: payload }),
  updateArticle: (id, payload) => request(`/articles/${id}`, { method: "PUT", body: payload }),
  deleteArticle: (id) => request(`/articles/${id}`, { method: "DELETE" }),
  uploadArticleImage: (file) => {
    const formData = new FormData();
    formData.append("image", file);
    return request("/articles/upload", { method: "POST", body: formData });
  },

  uploadQuizMedia: (file) => {
    const formData = new FormData();
    formData.append("file", file);
    return request("/quiz-media/upload", { method: "POST", body: formData });
  },

  getQuizCategories: () => request("/quiz-categories"),
  createQuizCategory: (payload) => request("/quiz-categories", { method: "POST", body: payload }),
  updateQuizCategory: (id, payload) => request(`/quiz-categories/${id}`, { method: "PUT", body: payload }),
  deleteQuizCategory: (id) => request(`/quiz-categories/${id}`, { method: "DELETE" }),

  getQuizzes: () => request("/quizzes"),
  getQuiz: (id) => request(`/quizzes/${id}`),
  createQuiz: (payload) => request("/quizzes", { method: "POST", body: payload }),
  updateQuiz: (id, payload) => request(`/quizzes/${id}`, { method: "PUT", body: payload }),
  deleteQuiz: (id) => request(`/quizzes/${id}`, { method: "DELETE" }),

  getAds: () => request("/ads"),
  uploadAdImage: (file) => {
    const formData = new FormData();
    formData.append("image", file);
    return request("/ads/upload", { method: "POST", body: formData });
  },
  createAd: (payload) => request("/ads", { method: "POST", body: payload }),
  updateAd: (id, payload) => request(`/ads/${id}`, { method: "PUT", body: payload }),
  deleteAd: (id) => request(`/ads/${id}`, { method: "DELETE" }),

  getSettings: () => request("/settings"),
  updateSettings: (payload) => request("/settings", { method: "PUT", body: payload }),

  getStats: () => request("/stats"),
  getClicks: (params = {}) => request(`/clicks?${qs(typeof params === "number" ? { page: params } : params)}`),
  clicksCsvUrl: (params = {}) => `${API_BASE}/admin/clicks/export.csv?${qs(params)}`,
  getOverview: (params = {}) => request(`/reports/overview?${qs(params)}`),
  getQuality: (params = {}) => request(`/reports/quality?${qs(params)}`),
  getBotsReport: (params = {}) => request(`/reports/bots?${qs(params)}`),
  clearReports: () => request("/reports", { method: "DELETE" }),
};
