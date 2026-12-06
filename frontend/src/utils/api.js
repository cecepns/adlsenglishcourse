import axios from "axios";

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || "https://api.kingcreativestudio.my.id/adls/api" });

export function resolveAssetUrl(url) {
  if (!url) return "";
  if (/^(https?:\/\/|data:|blob:)/i.test(url)) return url;
  const base = (import.meta.env.VITE_API_URL || "https://api.kingcreativestudio.my.id/adls/api").replace(/\/api\/?$/, "");
  return `${base}${url.startsWith("/") ? "" : "/"}${url}`;
}

api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem("token");
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

api.interceptors.response.use((r) => r, (e) => {
  const url = String(e.config?.url || "");
  const isPlacementPublic =
    typeof window !== "undefined" &&
    (window.location.pathname.startsWith("/placement-test") || url.includes("/placement-test/"));
  if (e.response?.status === 401 && !url.includes("/auth/login") && !isPlacementPublic) {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "/login";
  }
  return Promise.reject(e);
});
