/// <reference types="vitest/config" />
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // Inline (empty) PostCSS config: Tailwind runs as a Vite plugin, and this stops Vite
  // from picking up a postcss.config file from a parent folder.
  css: { postcss: {} },
  server: { port: 5173, strictPort: true },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    env: { VITE_API_URL: "http://api.test" },
  },
});
