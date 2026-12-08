// The Vercel rewrite forwards the API path from the frontend origin, including previews.
export const apiBaseUrl = window.location.hostname.endsWith(".vercel.app") ? ""
  : (import.meta.env.VITE_API_URL ?? "").trim().replace(/\/+$/, "");
