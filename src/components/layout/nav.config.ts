import {
  Bot,
  Building2,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  Leaf,
  LineChart,
  Lock,
  Map,
  Megaphone,
  Receipt,
  ScrollText,
  Settings2,
  Siren,
  SlidersHorizontal,
  Ticket,
  TrainFront,
  Users,
  type LucideIcon,
} from "lucide-react";
import { canAccessRoute, normalizePath, type ProtectedPath, type Role } from "@/lib/auth";

// Cấu trúc menu (nhóm, nhãn, icon, mô tả). Quyền xem từng mục KHÔNG khai báo ở đây mà lấy từ
// ROUTE_ACCESS trong `@/lib/auth/permissions` — kiểu `ProtectedPath` buộc mọi mục menu phải có quy tắc.
// Các chức năng gần nhau được gom thành tab trong cùng một trang (xem `PageTabs`) thay vì tách menu.
export type NavItem = { to: ProtectedPath; label: string; icon: LucideIcon; description: string };
export type NavGroup = { title: string; items: NavItem[] };

export const navGroups: NavGroup[] = [
  {
    title: "Chung",
    items: [
      {
        to: "/",
        label: "Tổng quan",
        icon: LayoutDashboard,
        description: "Chỉ số chính, doanh thu và lưu lượng trong ngày",
      },
    ],
  },
  {
    title: "Mạng lưới",
    items: [
      {
        to: "/map",
        label: "Bản đồ hệ thống",
        icon: Map,
        description: "Tuyến, ga, thông báo đang hiệu lực, vị trí tàu mô phỏng và xe buýt kết nối",
      },
      {
        to: "/stations",
        label: "Ga & tuyến",
        icon: Building2,
        description: "Danh sách ga, thứ tự ga và lý trình từng tuyến",
      },
      {
        to: "/trains",
        label: "Tàu & vận hành",
        icon: TrainFront,
        description: "Đoàn tàu và cấu hình vận hành theo phiên bản",
      },
    ],
  },
  {
    title: "Kinh doanh",
    items: [
      {
        to: "/tickets",
        label: "Giá vé & gửi xe",
        icon: Ticket,
        description: "Loại vé, bãi xe và giá gửi xe",
      },
      {
        to: "/green-journey",
        label: "Hành trình xanh",
        icon: Leaf,
        description: "Công thức CPoint, nâng hạng thành viên và chính sách ưu đãi",
      },
    ],
  },
  {
    title: "Khách hàng",
    items: [
      {
        to: "/notifications",
        label: "Thông báo vận hành",
        icon: Megaphone,
        description: "Soạn và gửi thông báo vận hành tới các nhóm người dùng",
      },
      {
        to: "/chatbot",
        label: "Chatbot hỗ trợ",
        icon: Bot,
        description: "Thống kê, lịch sử hội thoại và kho tri thức của chatbot",
      },
      {
        to: "/student-verifications",
        label: "Xác nhận sinh viên",
        icon: GraduationCap,
        description: "Hệ thống tự xác nhận thẻ sinh viên; chỉ hồ sơ nghi ngờ mới cần người xem",
      },
    ],
  },
  {
    title: "Điều hành",
    items: [
      {
        to: "/approvals",
        label: "Hộp yêu cầu",
        icon: Inbox,
        description:
          "Đề xuất của Admin chờ Manager duyệt, yêu cầu Manager gửi Admin và chính sách đang áp dụng",
      },
      {
        to: "/incidents",
        label: "Sự cố tại ga",
        icon: Siren,
        description: "Theo dõi sự cố nhân viên ga báo từ app và quyết định báo cho hành khách",
      },
    ],
  },
  {
    title: "Tài chính",
    items: [
      {
        to: "/transactions",
        label: "Giao dịch & đối soát",
        icon: Receipt,
        description: "Tra cứu giao dịch và xác nhận đối soát trên cùng một danh sách",
      },
      {
        to: "/period-closing",
        label: "Chốt kỳ",
        icon: Lock,
        description: "Chốt sổ và quyết toán theo tháng",
      },
    ],
  },
  {
    title: "Giám sát",
    items: [
      {
        to: "/reports",
        label: "Thống kê & báo cáo",
        icon: LineChart,
        description: "Doanh thu và lưu lượng hành khách của toàn mạng lưới và từng ga",
      },
      {
        to: "/audit-logs",
        label: "Nhật ký hệ thống",
        icon: ScrollText,
        description: "Lịch sử thao tác của người dùng quản trị",
      },
    ],
  },
  {
    title: "Hệ thống",
    items: [
      {
        to: "/users",
        label: "Tài khoản & phân công",
        icon: Users,
        description: "Nhân sự nội bộ, tài khoản hành khách và phân công theo ga",
      },
      {
        to: "/settings",
        label: "Vai trò & phân quyền",
        icon: Settings2,
        description: "Tạo vai trò và gán quyền cho từng vai trò",
      },
      {
        to: "/system-params",
        label: "Tham số hệ thống",
        icon: SlidersHorizontal,
        description: "Cấu hình nghiệp vụ chung, thay đổi phải được Manager phê duyệt",
      },
    ],
  },
];

/** Menu được thấy bởi ít nhất một vai trò của tài khoản (nhóm rỗng bị ẩn). */
export function getVisibleNavGroups(roles: Role | readonly Role[]): NavGroup[] {
  return navGroups
    .map((group) => ({ ...group, items: group.items.filter((i) => canAccessRoute(roles, i.to)) }))
    .filter((group) => group.items.length > 0);
}

export function findNavItem(pathname: string): NavItem | undefined {
  const path = normalizePath(pathname);
  return navGroups.flatMap((g) => g.items).find((i) => i.to === path);
}

export function findNavGroup(pathname: string): NavGroup | undefined {
  const path = normalizePath(pathname);
  return navGroups.find((g) => g.items.some((i) => i.to === path));
}
