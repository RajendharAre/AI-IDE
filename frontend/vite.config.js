import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Forward API and preview calls to FastAPI so the browser sees one origin.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "http://127.0.0.1:8000",
      "/preview": "http://127.0.0.1:8000",
      "/workspace-preview": "http://127.0.0.1:8000",
    },
  },
});
