import type { Role } from "./auth.types";

/**
 * NGUỒN DUY NHẤT cho phân quyền phía giao diện.
 *
 * - ROUTE_ACCESS: vai trò nào được mở màn hình nào (menu, route guard và test đều đọc từ đây).
 * - ACTION_ACCESS: vai trò nào được thực hiện thao tác nhạy cảm bên trong một màn hình.
 *
 * Lưu ý: đây chỉ là lớp chặn ở UI. Khi có backend thật, API phải kiểm tra lại quyền ở server.
 */

export const ROLES: readonly Role[] = ["ADMIN", "MANAGER", "ACCOUNTANT"];

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Admin",
  MANAGER: "Manager",
  ACCOUNTANT: "Kế toán",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  ADMIN:
    "Cấu hình mạng lưới, giá vé, Hành trình xanh, tài khoản, xử lý sự cố tại ga và yêu cầu từ Manager",
  MANAGER:
    "Phê duyệt thay đổi, gửi yêu cầu cho Admin, xem xét hồ sơ sinh viên, xử lý sự cố và theo dõi chính sách",
  ACCOUNTANT: "Giao dịch, đối soát và chốt kỳ tài chính",
};

const ADMIN: readonly Role[] = ["ADMIN"];
const MANAGER: readonly Role[] = ["MANAGER"];
const ACCOUNTANT: readonly Role[] = ["ACCOUNTANT"];
const FINANCE: readonly Role[] = ["ADMIN", "ACCOUNTANT"];
const OVERSIGHT: readonly Role[] = ["ADMIN", "MANAGER"];
const EVERYONE: readonly Role[] = ROLES;

export const ROUTE_ACCESS = {
  "/": EVERYONE,
  // Mạng lưới (bản đồ có lớp xe buýt · tab danh sách ga/tuyến)
  "/map": ADMIN,
  "/stations": ADMIN,
  "/trains": ADMIN,
  // Kinh doanh (tab: loại vé/gửi xe · CPoint/nâng hạng/chính sách ưu đãi).
  // Manager không vào trang này: duyệt cấu hình ở Hộp phê duyệt, xem ở Chính sách đang áp dụng.
  "/tickets": ADMIN,
  "/green-journey": ADMIN,
  // Khách hàng: thông báo tới hành khách + chatbot hỗ trợ tích hợp trong app.
  // Chatbot (CHATBOT_MANAGE) chỉ Admin có; Manager không có quyền nên không thấy mục này.
  "/notifications": ADMIN,
<<<<<<< HEAD
  "/chatbot": ADMIN,
  // Hồ sơ, ảnh thẻ và quyết định xác nhận sinh viên là của Manager (STUDENT_VERIFY); Admin không có quyền này.
=======
  "/chatbot": OVERSIGHT,
  // Xác nhận sinh viên thuộc Manager; Admin thuần không thấy trang này.
>>>>>>> b3c2184e4a34f50cc0e38d5a583b80315ed68918
  "/student-verifications": MANAGER,
  // Điều hành: hộp yêu cầu hai chiều. Manager duyệt đề xuất của Admin và gửi yêu cầu cho Admin;
  // Admin xử lý yêu cầu và theo dõi đề xuất của mình. Ai được làm gì nằm ở ACTION_ACCESS.
  "/approvals": OVERSIGHT,
  // Sự cố nhân viên ga báo từ app: chỉ Admin và Manager.
  "/incidents": OVERSIGHT,
  // Tài chính (đối soát nằm ngay trong danh sách giao dịch)
  "/transactions": FINANCE,
  "/period-closing": ACCOUNTANT,
  // Giám sát: doanh thu và lưu lượng theo ga. Phần nào hiện (doanh thu, lưu lượng, nút xuất) đọc theo
  // quyền backend trả về: REPORT_VIEW, REPORT_TRAFFIC_VIEW, REPORT_EXPORT (xem pages/reports/hooks).
  "/reports": EVERYONE,
  "/audit-logs": ADMIN,
  // Hệ thống (tab: tài khoản/phân công ga)
  "/users": ADMIN,
  "/settings": ADMIN,
  // Tham số nghiệp vụ dùng chung: Admin đề xuất (ACTION_ACCESS), Manager xem và duyệt ở Hộp phê duyệt.
  "/system-params": OVERSIGHT,
  // Cài đặt tài khoản cá nhân (hồ sơ, mật khẩu, thông báo, giao diện) — mở từ thẻ người dùng.
  "/profile": EVERYONE,
} as const satisfies Record<string, readonly Role[]>;

export type ProtectedPath = keyof typeof ROUTE_ACCESS;

export const ACTION_ACCESS = {
  /** Đọc nội dung hội thoại của hành khách với chatbot (dữ liệu cá nhân). */
  "chatbot.conversations": ADMIN,
  /** Thêm, sửa, bật/tắt câu hỏi trong kho tri thức (chatbot_faq). */
  "chatbot.manage": ADMIN,
  /**
   * Đối soát là nghiệp vụ kế toán: chỉ Kế toán được tick chọn giao dịch và xác nhận "Đã đối soát".
   * Admin vẫn mở được trang Giao dịch & đối soát (FINANCE ở ROUTE_ACCESS) nhưng chỉ xem.
   */
  "reconciliation.confirm": ACCOUNTANT,
  /** Đổi trạng thái sự cố, duyệt hoặc từ chối báo hành khách. */
  "incidents.manage": OVERSIGHT,
  /** Quyết định hồ sơ sinh viên máy không tự xử lý được, như các phê duyệt khác của Manager. */
  "student.review": MANAGER,
  /** Chỉnh quy tắc tự động xác nhận sinh viên (backend áp dụng ngay, quyền STUDENT_POLICY_MANAGE). Admin không có quyền xem hay duyệt hồ sơ. */
  "student.configure": ADMIN,
  /** Đề xuất thay đổi tham số hệ thống. */
  "params.edit": ADMIN,
  /** Phê duyệt / từ chối đề xuất thay đổi của Admin. */
  "approval.decide": MANAGER,
  /** Gửi yêu cầu cho Admin, xác nhận kết quả hoặc mở lại yêu cầu. */
  "workRequest.create": MANAGER,
  /** Nhận, hỏi lại, báo hoàn thành hoặc từ chối yêu cầu của Manager. */
  "workRequest.handle": ADMIN,
} as const satisfies Record<string, readonly Role[]>;

export type Action = keyof typeof ACTION_ACCESS;

/** Các route không cần đăng nhập. */
export const PUBLIC_PATHS = ["/login", "/forgot-password", "/reset-password"] as const;

export function normalizePath(pathname: string): string {
  const path = pathname.split(/[?#]/)[0] || "/";
  return path.length > 1 ? path.replace(/\/+$/, "") : path;
}

export function isPublicPath(pathname: string): boolean {
  const path = normalizePath(pathname);
  return PUBLIC_PATHS.some((p) => p === path);
}

/** Tìm quy tắc khớp nhất (hỗ trợ route con như /users/U1000 kế thừa quyền của /users). */
export function findRouteRule(pathname: string): readonly Role[] | undefined {
  const path = normalizePath(pathname);
  if (path in ROUTE_ACCESS) return ROUTE_ACCESS[path as ProtectedPath];
  const parent = (Object.keys(ROUTE_ACCESS) as ProtectedPath[])
    .filter((p) => p !== "/" && path.startsWith(p + "/"))
    .sort((a, b) => b.length - a.length)[0];
  return parent ? ROUTE_ACCESS[parent] : undefined;
}

/**
 * Role có được mở đường dẫn này không.
 * Đường dẫn chưa khai báo (vd. 404) được cho qua để hiện trang "không tìm thấy";
 * test `permissions.test.ts` đảm bảo mọi route thật đều đã khai báo ở ROUTE_ACCESS.
 */
export function canAccessRoute(roles: Role | readonly Role[], pathname: string): boolean {
  const rule = findRouteRule(pathname);
  const roleList = Array.isArray(roles) ? roles : [roles];
  return rule ? roleList.some((role) => rule.includes(role)) : true;
}

export function can(roles: Role | readonly Role[], action: Action): boolean {
  const roleList = Array.isArray(roles) ? roles : [roles];
  return roleList.some((role) => (ACTION_ACCESS[action] as readonly Role[]).includes(role));
}

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}
