import { defineConfig, devices } from "@playwright/test";

/**
 * E2E web ↔ backend thật.
 *   E2E_API_URL  backend đã nạp seed/metro-demo-seed.sql (mặc định http://localhost:8081)
 *   E2E_WEB_URL  web đang chạy; bỏ trống thì Playwright tự chạy `pnpm dev` ở cổng 3000
 * Chạy: pnpm e2e   → báo cáo HTML ở playwright-report/, tổng hợp lỗi ở e2e-results/issues.json
 */
const API = process.env.E2E_API_URL ?? "http://localhost:8081";
const WEB = process.env.E2E_WEB_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  outputDir: "e2e-results/artifacts",
  use: {
    baseURL: WEB,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-viewport", use: { ...devices["Pixel 7"] }, grep: /@responsive/ },
  ],
  webServer: process.env.E2E_WEB_URL
    ? undefined
    : {
        command: "pnpm dev --port 3000",
        url: WEB,
        reuseExistingServer: true,
        timeout: 180_000,
        env: { VITE_API_BASE_URL: API },
      },
});
