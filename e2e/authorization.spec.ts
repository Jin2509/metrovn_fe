import { expect, test, type Page } from "@playwright/test";

const pages = [
  { path: "/map", allowed: ["ADMIN"] },
  { path: "/stations", allowed: ["ADMIN"] },
  { path: "/trains", allowed: ["ADMIN"] },
  { path: "/incidents", allowed: ["ADMIN", "MANAGER"] },
  { path: "/chatbot", allowed: ["ADMIN", "MANAGER"] },
] as const;
const roles = ["ADMIN", "MANAGER", "ACCOUNTANT"] as const;

async function mockApi(page: Page) {
  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      await route.fulfill({ status: 200, json: [] });
    },
  );
}

for (const role of roles) {
  for (const route of pages) {
    const allowed = (route.allowed as readonly string[]).includes(role);
    test(`${role} ${allowed ? "được phép" : "bị chặn"} ${route.path}`, async ({ page }) => {
      await mockApi(page);
      await page.addInitScript(
        (session) => {
          localStorage.setItem("metro.session.v1", JSON.stringify(session));
        },
        {
          accessToken: "e2e-access",
          refreshToken: "e2e-refresh",
          expiresAt: Date.now() + 60 * 60_000,
          user: {
            id: "e2e-user",
            email: `${role.toLowerCase()}@example.test`,
            name: `Test ${role}`,
            role,
            permissions: [],
          },
        },
      );
      await page.goto(route.path);

      const denied = page.getByText("Bạn không có quyền truy cập", { exact: true });
      if (allowed) {
        await expect(denied).toHaveCount(0);
        await expect(page.getByRole("main")).toBeVisible();
      } else {
        await expect(denied).toBeVisible();
      }
    });
  }
}
