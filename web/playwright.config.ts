import { defineConfig } from "@playwright/test";

// End-to-end tests run against the Firebase emulators (start them first with `npm run emulators` from the
// repository root) and a dev server on port 5174 that reads the separate project demo-ugnay-e2e, which the
// global setup fills with the synthetic demo data. Your demo-ugnay data is never touched.
// By default the tests use the Chrome installed on this computer; set PW_CHANNEL=msedge to use Edge, or
// PW_CHANNEL=chromium after `npx playwright install chromium`.
const PORT = 5174;
const channel = process.env.PW_CHANNEL ?? "chrome";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    channel: channel === "chromium" ? undefined : channel,
    trace: "retain-on-failure",
    timezoneId: "America/Los_Angeles",
    locale: "en-US",
    // The site animates page changes and lists. Tests run with reduced motion (which the CSS honours)
    // so accessibility checks never measure an element halfway through a fade.
    reducedMotion: "reduce",
  },
  webServer: {
    // --bypass-lock lets the tests run while your own dev server (port 5173) is also running.
    command: `npm run dev -- --port ${PORT} --strictPort --bypass-lock`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: { VITE_FIREBASE_PROJECT_ID: "demo-ugnay-e2e" },
  },
});
