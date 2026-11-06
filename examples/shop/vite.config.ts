import { personaDevtools } from "@egfiskeseth/persona-devtools/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // personaDevtools() serves the persona routes from Vite's dev server; vite build leaves it out.
  plugins: [react(), personaDevtools()],
  server: { port: 5173 },
});
