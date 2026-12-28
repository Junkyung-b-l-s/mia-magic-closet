import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  build: { license: { fileName: "assets/dependency-licenses.md" } },
  server: {
    host: "127.0.0.1",
    port: 5196,
    strictPort: true,
    ...(mode === "test-browser" ? { hmr: false as const, watch: null } : {}),
  },
  preview: { host: "127.0.0.1", port: 4196, strictPort: true },
  worker: { format: "es" },
  optimizeDeps: {
    exclude: ["pronunciada"],
    include: ["@tensorflow-models/blazeface", "@tensorflow/tfjs-core", "@tensorflow/tfjs-backend-cpu"],
  },
  cacheDir: mode === "test-browser" ? "node_modules/.vite-test-browser" : "node_modules/.vite",
}));
