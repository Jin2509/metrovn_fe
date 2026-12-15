import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { navGroups } from "@/components/layout/nav.config";
import { routeTree } from "@/routeTree.gen";
import {
  PUBLIC_PATHS,
  ROLES,
  ROUTE_ACCESS,
  can,
  canAccessRoute,
  findRouteRule,
  isPublicPath,
} from "./permissions";

describe("ROUTE_ACCESS", () => {
  it("khai báo quyền cho mọi route thật của app (trừ trang công khai)", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const registered = Object.keys(router.routesByPath).filter(
      (path) => !(PUBLIC_PATHS as readonly string[]).includes(path),
    );

    expect(registered.length).toBeGreaterThan(0);
    for (const path of registered) expect(ROUTE_ACCESS, path).toHaveProperty([path]);
  });

  it("không có mục menu nào thiếu quy tắc, và mọi quy tắc đều có route thật", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    for (const item of navGroups.flatMap((g) => g.items)) {
      expect(ROUTE_ACCESS, item.to).toHaveProperty([item.to]);
    }
    for (const path of Object.keys(ROUTE_ACCESS)) {
      expect(router.routesByPath, path).toHaveProperty([path]);
    }
  });

  it("mọi vai trò đều mở được trang tổng quan và mỗi route có ít nhất một vai trò", () => {
    for (const role of ROLES) expect(canAccessRoute(role, "/")).toBe(true);
    for (const [path, roles] of Object.entries(ROUTE_ACCESS)) {
      expect(roles.length, path).toBeGreaterThan(0);
    }
  });
});

describe("canAccessRoute", () => {
  it("Admin: cấu hình hệ thống nhưng không phê duyệt hay chốt kỳ", () => {
    expect(canAccessRoute("ADMIN", "/users")).toBe(true);
    expect(canAccessRoute("ADMIN", "/audit-logs")).toBe(true);
    expect(canAccessRoute("ADMIN", "/transactions")).toBe(true);
    // Vào Hộp yêu cầu để xử lý yêu cầu của Manager, nhưng không được duyệt đề xuất.
    expect(canAccessRoute("ADMIN", "/approvals")).toBe(true);
    expect(can("ADMIN", "approval.decide")).toBe(false);
    expect(canAccessRoute("ADMIN", "/period-closing")).toBe(false);
  });

  it("Manager: phê duyệt, chính sách, doanh thu và xác nhận sinh viên, không có chatbot", () => {
    expect(canAccessRoute("MANAGER", "/approvals")).toBe(true);
    expect(canAccessRoute("MANAGER", "/reports")).toBe(true);
    expect(canAccessRoute("MANAGER", "/chatbot")).toBe(false);
    expect(canAccessRoute("MANAGER", "/student-verifications")).toBe(true);
    expect(canAccessRoute("MANAGER", "/users")).toBe(false);
    expect(canAccessRoute("MANAGER", "/settings")).toBe(false);
    expect(canAccessRoute("MANAGER", "/transactions")).toBe(false);
  });

  it("chatbot: chỉ Admin vào", () => {
    expect(canAccessRoute("ADMIN", "/chatbot")).toBe(true);
    expect(canAccessRoute("MANAGER", "/chatbot")).toBe(false);
    expect(canAccessRoute("ACCOUNTANT", "/chatbot")).toBe(false);
  });

  it("cấu hình hệ thống chỉ Admin; cài đặt tài khoản cho mọi vai trò", () => {
    expect(canAccessRoute("ADMIN", "/settings")).toBe(true);
    expect(canAccessRoute("ACCOUNTANT", "/settings")).toBe(false);
    for (const role of ROLES) expect(canAccessRoute(role, "/profile"), role).toBe(true);
  });

  it("tài khoản đa vai trò gộp quyền route và action", () => {
    const roles = ["ADMIN", "MANAGER"] as const;
    expect(canAccessRoute("ADMIN", "/student-verifications")).toBe(false);
    expect(canAccessRoute(roles, "/student-verifications")).toBe(true);
    expect(can(roles, "student.review")).toBe(true);
    expect(can(roles, "student.configure")).toBe(true);
  });

  it("Kế toán: giao dịch, đối soát, doanh thu, chốt kỳ", () => {
    for (const path of ["/transactions", "/reports", "/period-closing"])
      expect(canAccessRoute("ACCOUNTANT", path), path).toBe(true);
    expect(canAccessRoute("ACCOUNTANT", "/users")).toBe(false);
    expect(canAccessRoute("ACCOUNTANT", "/approvals")).toBe(false);
  });

  it("chuẩn hóa dấu / cuối, query, hash và kế thừa quyền cho route con", () => {
    expect(canAccessRoute("MANAGER", "/users/")).toBe(false);
    expect(canAccessRoute("MANAGER", "/users?tab=1")).toBe(false);
    expect(canAccessRoute("MANAGER", "/users/U1000")).toBe(false);
    expect(canAccessRoute("ADMIN", "/users/U1000#top")).toBe(true);
    // "/usersx" không phải route con của "/users"
    expect(findRouteRule("/usersx")).toBeUndefined();
  });

  it("đường dẫn lạ (404) được cho qua để hiện trang không tìm thấy", () => {
    expect(canAccessRoute("MANAGER", "/khong-ton-tai")).toBe(true);
  });
});

describe("can (thao tác)", () => {
  it("chỉ Admin đọc hội thoại và sửa kiến thức/cấu hình chatbot", () => {
    for (const action of ["chatbot.conversations", "chatbot.manage"] as const) {
      expect(can("ADMIN", action), action).toBe(true);
      expect(can("MANAGER", action), action).toBe(false);
      expect(can("ACCOUNTANT", action), action).toBe(false);
    }
  });

  it("sự cố: chỉ Admin và Manager vào trang và xử lý được", () => {
    for (const role of ["ADMIN", "MANAGER"] as const) {
      expect(canAccessRoute(role, "/incidents"), role).toBe(true);
      expect(can(role, "incidents.manage"), role).toBe(true);
    }
    expect(canAccessRoute("ACCOUNTANT", "/incidents")).toBe(false);
    expect(can("ACCOUNTANT", "incidents.manage")).toBe(false);
  });

  it("xác nhận sinh viên: Manager quyết định ngoại lệ, Admin chỉnh quy tắc", () => {
    expect(can("MANAGER", "student.review")).toBe(true);
    expect(can("ADMIN", "student.review")).toBe(false);
    expect(can("ADMIN", "student.configure")).toBe(true);
    expect(can("MANAGER", "student.configure")).toBe(false);
    expect(canAccessRoute("ADMIN", "/student-verifications")).toBe(false);
    expect(canAccessRoute("MANAGER", "/student-verifications")).toBe(true);
    expect(canAccessRoute("ACCOUNTANT", "/student-verifications")).toBe(false);
  });

  it("tham số hệ thống: Admin đề xuất, Manager chỉ xem, Kế toán không vào", () => {
    expect(can("ADMIN", "params.edit")).toBe(true);
    expect(can("MANAGER", "params.edit")).toBe(false);
    expect(canAccessRoute("MANAGER", "/system-params")).toBe(true);
    expect(canAccessRoute("ACCOUNTANT", "/system-params")).toBe(false);
  });

  it("Hành trình xanh: Admin cấu hình, Manager duyệt ở hộp phê duyệt", () => {
    expect(canAccessRoute("ADMIN", "/green-journey")).toBe(true);
    expect(canAccessRoute("MANAGER", "/green-journey")).toBe(false);
  });
});

describe("isPublicPath", () => {
  it("chỉ đăng nhập và quên mật khẩu là công khai", () => {
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/login/")).toBe(true);
    expect(isPublicPath("/forgot-password")).toBe(true);
    expect(isPublicPath("/reset-password")).toBe(true);
    expect(isPublicPath("/users")).toBe(false);
    expect(isPublicPath("/")).toBe(false);
  });
});
