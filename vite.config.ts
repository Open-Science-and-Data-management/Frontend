/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    // Same origin in the browser, so the sign-in cookie works without CORS.
    // The backend scopes that cookie to /auth, which is /api/auth from here.
    proxy: {
      "/api": {
        target: process.env.BACKEND_URL ?? "http://localhost:3000",
        rewrite: (url) => url.replace(/^\/api/, ""),
        cookiePathRewrite: { "/auth": "/api/auth" },
      },
    },
  },
  test: {
    // The stores persist through localStorage, which only exists in a DOM.
    environment: "jsdom",
    include: ["src/**/*.test.ts"],
    restoreMocks: true,
  },
});
