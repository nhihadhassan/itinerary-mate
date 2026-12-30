import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: /.*\.spec\.ts/,
  timeout: 25000,
  workers: 3,
  webServer: {
    command: "npx vite preview --host 127.0.0.1 --port 5318",
    url: "http://127.0.0.1:5318",
    reuseExistingServer: false,
  },
  use: {
    baseURL: "http://127.0.0.1:5318",
    contextOptions: { reducedMotion: "reduce" },
    // Ordinary UI tests use the offline route geometry; routing has its own
    // deterministic fixtures. Avoid querying the public route providers in tests.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: "http://127.0.0.1:5318",
          localStorage: [{ name: "atlas-network-routes", value: "off" }],
        },
      ],
    },
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: { browserName: "chromium", viewport: { width: 1200, height: 992 } },
    },
    {
      name: "phone",
      use: {
        browserName: "webkit",
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: "compact",
      use: { browserName: "chromium", viewport: { width: 320, height: 568 } },
    },
  ],
});
