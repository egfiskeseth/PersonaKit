import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // The API and persona-kit live on the Express server. The Host header stays
    // localhost:5173, which is what persona-kit's localhost check reads.
    proxy: { "/api": "http://localhost:3001" },
  },
});
