/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The app imports shared JSON from ../config (guide rules, exchange rates, feature flags),
// so the dev server may read one level up.
export default defineConfig({
  plugins: [react()],
  envDir: "..", // read VITE_* settings from the repository's .env
  server: { port: 5173, fs: { allow: [".."] } },
  test: {
    projects: [
      {
        extends: true,
        test: { name: "unit", include: ["tests/unit/**/*.test.ts"], environment: "node" },
      },
      {
        extends: true,
        test: { name: "rules", include: ["tests/rules/**/*.test.ts"], environment: "node", testTimeout: 20000, fileParallelism: false },
      },
    ],
  },
});
