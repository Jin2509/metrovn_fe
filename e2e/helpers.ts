import { expect, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

export const API = process.env.E2E_API_URL ?? "http://localhost:8081";
export const PASSWORD = "Doi-Mat-Khau-Nay@123";

export const ACCOUNTS = {
  ADMIN: "admin.demo@metroticket.test",
  MANAGER: "manager.demo@metroticket.test",
  ACCOUNTANT: "accountant.e2e@metroticket.test",
} as const;
export type WebRole = keyof typeof ACCOUNTS;

export type Issue = {
  role: string;
  page: string;
  kind: "console" | "pageerror" | "api" | "ui-error" | "blank" | "slow" | "denied";
  detail: string;
};

const OUT = path.resolve("e2e-results/issues.json");

export function saveIssues(issues: Issue[]) {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const prev: Issue[] = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : [];
  fs.writeFileSync(OUT, JSON.stringify([...prev, ...issues], null, 2));
}

/** Ghi lại mọi lỗi console, lỗi JS chưa bắt và request API ≥ 400 của trang. */
export function watch(page: Page, role: string, current: () => string) {
  const issues: Issue[] = [];
  page.on("console", (m) => {
    if (m.type() === "error")
      issues.push({ role, page: current(), kind: "console", detail: m.text().slice(0, 400) });
  });
  page.on("pageerror", (e) =>
    issues.push({
      role,
      page: current(),
      kind: "pageerror",
      detail: `${e.name}: ${e.message}`.slice(0, 400),
    }),
  );
  page.on("response", async (r) => {
    const url = r.url();
    if (!url.startsWith(API) || r.status() < 400) return;
    let body = "";
    try {
      body = (await r.text()).slice(0, 250);
    } catch {
      /* body đã bị huỷ */
    }
    issues.push({
      role,
      page: current(),
      kind: "api",
      detail: `${r.request().method()} ${url.replace(API, "")} → ${r.status()} ${body}`,
    });
  });
  page.on("requestfailed", (r) => {
    // ERR_ABORTED: request bị huỷ do chuyển trang, không phải lỗi
    if (
      r.url().startsWith(API) &&
      !r.url().includes("/stream") &&
      r.failure()?.errorText !== "net::ERR_ABORTED"
    )
      issues.push({
        role,
        page: current(),
        kind: "api",
        detail: `${r.method()} ${r.url().replace(API, "")} → FAILED ${r.failure()?.errorText}`,
      });
  });
  return issues;
}

/** Chờ React hydrate xong: bấm sớm hơn thì form submit kiểu HTML gốc (GET /login?). */
export async function gotoLogin(page: Page) {
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(() => {
    const el = document.querySelector("#login-email");
    return !!el && Object.keys(el).some((k) => k.startsWith("__react"));
  });
}

export async function login(page: Page, email: string, password = PASSWORD) {
  await gotoLogin(page);
  await page.locator("#login-email").fill(email);
  await page.locator("#login-password").fill(password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
}

/** Tạo tài khoản Kế toán qua API admin nếu chưa có (seed demo không có vai trò này). */
export async function ensureAccountant() {
  const tok = await apiLogin(ACCOUNTS.ADMIN);
  const res = await fetch(`${API}/api/admin/users`, {
    method: "POST",
    headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: ACCOUNTS.ACCOUNTANT,
      temporaryPassword: PASSWORD,
      fullName: "Kế toán E2E",
      roles: ["ACCOUNTANT"],
    }),
  });
  expect([200, 201, 409], `tạo tài khoản kế toán: ${res.status} ${await res.text()}`).toContain(
    res.status,
  );
}

export async function apiLogin(email: string) {
  const res = await fetch(`${API}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  expect(res.status, `login ${email}`).toBe(200);
  return ((await res.json()) as { accessToken: string }).accessToken;
}
