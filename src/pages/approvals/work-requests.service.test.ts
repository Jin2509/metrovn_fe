import { describe, expect, it } from "vitest";
import type { WorkRequest } from "@/stores/requests";
import {
  isClosed,
  isOverdue,
  validateWorkRequest,
  waitingOn,
} from "@/pages/approvals/work-requests.service";

const request = (status: WorkRequest["status"], dueDate: string | null = null): WorkRequest => ({
  id: "c6bc53fe-e7f3-4f98-93bf-80f30f34c09d",
  category: "OPERATION",
  title: "Cập nhật lịch chạy",
  description: "Điều chỉnh giờ vận hành.",
  priority: "NORMAL",
  dueDate,
  status,
  createdBy: "3ebc28f3-a70f-4efb-890a-b8c04f07d967",
  createdAt: "2026-12-01T10:00:00Z",
  handledBy: null,
  infoRequest: null,
  managerResponse: null,
  resolution: null,
  reopenReason: null,
  updatedAt: "2026-12-01T10:00:00Z",
});

describe("Manager ↔ Admin work request workflow", () => {
  it("routes open/in-progress work to Admin and info/resolution decisions to Manager", () => {
    expect(waitingOn(request("OPEN"))).toBe("ADMIN");
    expect(waitingOn(request("IN_PROGRESS"))).toBe("ADMIN");
    expect(waitingOn(request("NEEDS_INFO"))).toBe("MANAGER");
    expect(waitingOn(request("RESOLVED"))).toBe("MANAGER");
    expect(waitingOn(request("DONE"))).toBeNull();
    expect(waitingOn(request("DECLINED"))).toBeNull();
  });

  it("validates request fields and date deadlines", () => {
    expect(
      validateWorkRequest({
        category: "OTHER",
        title: " ",
        description: "",
        priority: "NORMAL",
      }),
    ).toMatchObject({ title: "Vui lòng nhập tiêu đề", description: "Vui lòng mô tả việc cần làm" });
    expect(
      validateWorkRequest({
        category: "OTHER",
        title: "Yêu cầu",
        description: "Mô tả",
        priority: "NORMAL",
        dueDate: "2000-01-01",
      }).dueDate,
    ).toBe("Hạn xử lý không được ở quá khứ");
  });

  it("treats only terminal statuses as closed and flags overdue active work", () => {
    expect(isClosed("DONE")).toBe(true);
    expect(isClosed("DECLINED")).toBe(true);
    expect(isClosed("RESOLVED")).toBe(false);
    expect(isOverdue(request("IN_PROGRESS", "2026-11-30"), "2026-12-01")).toBe(true);
    expect(isOverdue(request("DONE", "2026-11-30"), "2026-12-01")).toBe(false);
  });
});
