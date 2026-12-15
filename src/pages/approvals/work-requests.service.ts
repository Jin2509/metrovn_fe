import type { Role } from "@/lib/auth";
import type { WorkRequest } from "@/stores/requests";
import type { Approval } from "@/stores/admin";

export type WorkRequestInput = Pick<
  WorkRequest,
  "category" | "title" | "description" | "priority"
> & {
  dueDate?: string;
};

export const isClosed = (status: WorkRequest["status"]) =>
  status === "DONE" || status === "DECLINED";

/** Vai trò responsável pela próxima ação do fluxo atual. */
export function waitingOn(request: WorkRequest): Role | null {
  switch (request.status) {
    case "OPEN":
    case "IN_PROGRESS":
      return "ADMIN";
    case "NEEDS_INFO":
    case "RESOLVED":
      return "MANAGER";
    default:
      return null;
  }
}

export function inboxCount(
  roles: Role | readonly Role[],
  requests: WorkRequest[],
  approvals: Approval[],
): number {
  const roleList = Array.isArray(roles) ? roles : [roles];
  let count = 0;
  if (roleList.includes("ADMIN"))
    count += requests.filter((request) => waitingOn(request) === "ADMIN").length;
  if (roleList.includes("MANAGER")) {
    count += approvals.filter((approval) => approval.status === "PENDING").length;
    count += requests.filter(
      (request) => request.status === "NEEDS_INFO" || request.status === "RESOLVED",
    ).length;
  }
  return count;
}

export function isOverdue(request: WorkRequest, today = new Date().toISOString().slice(0, 10)) {
  return !!request.dueDate && !isClosed(request.status) && request.dueDate < today;
}

export function validateWorkRequest(input: WorkRequestInput) {
  const errors: Partial<Record<keyof WorkRequestInput, string>> = {};
  if (!input.title.trim()) errors.title = "Vui lòng nhập tiêu đề";
  else if (input.title.trim().length > 120) errors.title = "Tiêu đề tối đa 120 ký tự";
  if (!input.description.trim()) errors.description = "Vui lòng mô tả việc cần làm";
  else if (input.description.trim().length > 5000) errors.description = "Mô tả tối đa 5000 ký tự";
  if (input.dueDate && input.dueDate < new Date().toISOString().slice(0, 10))
    errors.dueDate = "Hạn xử lý không được ở quá khứ";
  return errors;
}
