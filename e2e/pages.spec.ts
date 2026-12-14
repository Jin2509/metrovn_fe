import { expect, test } from "@playwright/test";
import {
  ACCOUNTS,
  ensureAccountant,
  gotoLogin,
  login,
  saveIssues,
  watch,
  type WebRole,
} from "./helpers";

/** Mọi trang trong menu (src/components/layout/nav.config.ts). */
const PAGES = [
  "/",
  "/map",
  "/stations",
  "/trains",
  "/tickets",
  "/green-journey",
  "/notifications",
  "/chatbot",
  "/student-verifications",
  "/approvals",
  "/incidents",
  "/transactions",
  "/period-closing",
  "/reports",
  "/audit-logs",
  "/users",
  "/settings",
  "/system-params",
  "/profile",
];

// Chữ báo lỗi mà trang hiện ra khi gọi API hỏng
const ERROR_TEXT =
  /Không thể kết nối|Đã xảy ra lỗi|Có lỗi xảy ra|Không tải được|Lỗi máy chủ|Something went wrong|Internal Server Error/i;

test.beforeAll(async () => {
  await ensureAccountant();
});

for (const role of Object.keys(ACCOUNTS) as WebRole[]) {
  test(`${role}: mở mọi trang không lỗi`, async ({ page }) => {
    let current = "/login";
    const issues = watch(page, role, () => current);
    await login(page, ACCOUNTS[role]);

    for (const p of PAGES) {
      current = p;
      const t0 = Date.now();
      await page.goto(p);
      await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {
        issues.push({ role, page: p, kind: "slow", detail: "networkidle quá 20s" });
      });
      const ms = Date.now() - t0;
      if (ms > 8000) issues.push({ role, page: p, kind: "slow", detail: `tải ${ms}ms` });

      const main = page.locator("main");
      const text = (await main.count())
        ? await main.innerText()
        : await page.locator("body").innerText();
      if (text.trim().length < 20)
        issues.push({ role, page: p, kind: "blank", detail: "trang gần như trống" });
      const err = text.match(ERROR_TEXT);
      if (err) {
        const line = text.split("\n").find((l) => ERROR_TEXT.test(l)) ?? err[0];
        issues.push({ role, page: p, kind: "ui-error", detail: line.slice(0, 200) });
      }
      if (/không có quyền|Truy cập bị từ chối|Access denied/i.test(text))
        issues.push({ role, page: p, kind: "denied", detail: "trang báo không có quyền" });
      await page.screenshot({
        path: `e2e-results/screens/${role}${p === "/" ? "/home" : p}.png`,
        fullPage: true,
      });
    }
    saveIssues(issues);
    const hard = issues.filter(
      (i) => i.kind === "pageerror" || (i.kind === "api" && / → 5\d\d|FAILED/.test(i.detail)),
    );
    expect.soft(hard, JSON.stringify(hard, null, 1)).toHaveLength(0);
  });
}

test("đăng nhập sai mật khẩu báo lỗi, không vào được app", async ({ page }) => {
  await gotoLogin(page);
  await page.locator("#login-email").fill(ACCOUNTS.ADMIN);
  await page.locator("#login-password").fill("sai-mat-khau-123");
  await page.locator('button[type="submit"]').click();
  await expect(page.getByRole("alert")).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(/\/login/);
});

test("chưa đăng nhập vào trang bảo vệ thì chuyển về /login", async ({ page }) => {
  await page.goto("/users");
  await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
});

test("hành khách (PASSENGER) không dùng được web quản trị", async ({ page }) => {
  await gotoLogin(page);
  await page.locator("#login-email").fill("passenger.demo@metroticket.test");
  await page.locator("#login-password").fill("Doi-Mat-Khau-Nay@123");
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(4000);
  const body = await page.locator("body").innerText();
  const blocked =
    /\/login/.test(page.url()) || /không có quyền|không được phép|chỉ dành cho/i.test(body);
  expect(blocked, `URL ${page.url()}`).toBeTruthy();
});

test("@responsive tổng quan hiển thị được ở màn hình điện thoại", async ({ page }) => {
  await login(page, ACCOUNTS.ADMIN);
  await page.goto("/");
  await page.waitForLoadState("networkidle").catch(() => {});
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, "trang bị tràn ngang").toBeLessThanOrEqual(1);
});
