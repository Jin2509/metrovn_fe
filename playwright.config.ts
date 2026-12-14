import { defineConfig, devices } from "@playwright/test";

/**
 * Hai bộ E2E dùng chung cấu hình này:
 *
 * 1. `authorization` (e2e/authorization.spec.ts): kiểm tra phân quyền màn hình với API giả
 *    (page.route trả rỗng cho /api/*), không cần backend. Web tự chạy ở cổng 4173 với
 *    VITE_API_BASE_URL trỏ về chính nó. CI chỉ chạy bộ này: `pnpm e2e:mock`.
 *
 * 2. `desktop` / `mobile-viewport` (các spec còn lại): web ↔ backend thật.
 *    E2E_API_URL  backend đã nạp seed/metro-demo-seed.sql (mặc định http://localhost:8081)
 *    E2E_WEB_URL  web đang chạy; bỏ trống thì Playwright tự chạy `pnpm dev` ở cổng 3000
 *
 * Chạy tất cả: pnpm e2e → báo cáo HTML ở playwright-report/, tổng hợp lỗi ở e2e-results/issues.json
 */
const API = process.env.E2E_API_URL ?? "http://localhost:8081";
const WEB = process.env.E2E_WEB_URL ?? "http://localhost:3000";
const MOCK_PORT = 4173;
const MOCK_WEB = `http://127.0.0.1:${MOCK_PORT}`;
const MOCKED_SPECS = /authorization\.spec\.ts/;
const CI = !!process.env.CI;

/** Chỉ chạy bộ API giả (`--project=authorization`, như trong CI) thì không cần web nối backend thật. */
const onlyMocked = CI || process.argv.some((arg) => arg === "--project=authorization");

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: CI ? 1 : 0,
  reporter: CI ? "github" : [["list"], ["html", { open: "never" }]],
  outputDir: "e2e-results/artifacts",
  use: {
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
  },
  projects: [
    {
      name: "authorization",
      testMatch: MOCKED_SPECS,
      use: { ...devices["Desktop Chrome"], baseURL: MOCK_WEB },
    },
    {
      name: "desktop",
      testIgnore: MOCKED_SPECS,
      use: { ...devices["Desktop Chrome"], baseURL: WEB },
    },
    {
      name: "mobile-viewport",
      testIgnore: MOCKED_SPECS,
      grep: /@responsive/,
      use: { ...devices["Pixel 7"], baseURL: WEB },
    },
  ],
  webServer: [
    {
      // API cùng origin với web để page.route chặn được mà không vướng CORS.
      command: `pnpm exec vite --host 127.0.0.1 --port ${MOCK_PORT}`,
      url: MOCK_WEB,
      timeout: 120_000,
      reuseExistingServer: !CI,
      env: { VITE_API_BASE_URL: MOCK_WEB },
    },
    ...(process.env.E2E_WEB_URL || onlyMocked
      ? []
      : [
          {
            command: "pnpm dev --port 3000",
            url: WEB,
            reuseExistingServer: true,
            timeout: 180_000,
            env: { VITE_API_BASE_URL: API },
          },
        ]),
  ],
});
