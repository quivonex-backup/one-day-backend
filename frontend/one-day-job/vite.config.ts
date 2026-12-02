import {
  defineConfig,
  loadEnv,
  type ProxyOptions,
} from "vite";

import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  const target = env.VITE_API_BASE_URL?.trim();

  if (!target || !/^https?:\/\//i.test(target)) {
    throw new Error(
      "VITE_API_BASE_URL must be the full backend URL in .env.",
    );
  }

  const backendUrl = new URL(target);

  const isNgrok =
    /\.ngrok-free\.(dev|app)$/.test(backendUrl.hostname);

  const backendProxy: ProxyOptions = {
    target: backendUrl.origin,
    changeOrigin: true,
    secure: true,

    // Added by the development server, not the browser.
    headers: isNgrok
      ? {
          "ngrok-skip-browser-warning": "true",
        }
      : {},
  };

  const apiPrefixes = [
    "accounts",
    "common",
    "jobs",
    "applications",
    "notifications",
    "reviews",
    "dashboard",
    "chat",
    "reports",
    "disputes",
    "audit-logs",
  ];

  return {
    plugins: [react(), tailwindcss()],

    server: {
      proxy: Object.fromEntries(
        apiPrefixes.map((prefix) => [
          `/${prefix}`,
          backendProxy,
        ]),
      ),
    },
  };
});