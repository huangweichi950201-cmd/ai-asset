import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  base: process.env.VITE_BASE_PATH ?? "/",
  root: path.resolve(import.meta.dirname),
  plugins: [react(), tailwindcss()],
  define:
    mode === "demo"
      ? { "import.meta.env.VITE_DEMO_MODE": JSON.stringify("true") }
      : undefined,
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:3001"
    }
  },
  build: {
    outDir: path.resolve(import.meta.dirname, "../dist/web"),
    emptyOutDir: true
  }
}));
