import axios from "axios";
import { getCookie } from "cookies-next";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "https://admin.tix-eg.com";

/** Fired when the API refuses the saved token; AuthContext signs the browser out. */
export const AUTH_EXPIRED_EVENT = "tix:auth-expired";

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  headers: {
    Accept: "application/json",
    "Accept-Language": "ar",
    lang: "ar",
  },
});

// Request interceptor to add auth token + current UI language
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token") || getCookie("auth_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const lang = localStorage.getItem("tix_lang") || getCookie("lang");
    if (lang) {
      config.headers["Accept-Language"] = lang;
      config.headers["lang"] = lang;
    }
  }
  return config;
});

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // A saved token the API no longer accepts (the account was deleted, or
    // signed out elsewhere). Keeping it made the site look signed in while
    // every cart add failed, so the browser goes back to being a visitor.
    // The /auth/ routes answer 401 for a wrong password or Google token: not this.
    const sentToken = Boolean(error.config?.headers?.Authorization);
    const isAuthRoute = String(error.config?.url || "").includes("/auth/");
    if (error.response?.status === 401 && sentToken && !isAuthRoute && typeof window !== "undefined") {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    return Promise.reject(error);
  },
);

export default api;
export { API_BASE_URL };
