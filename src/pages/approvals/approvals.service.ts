import { useQueries } from "@tanstack/react-query";
import { useEffect } from "react";
import {
  announcementsApi,
  apiErrorMessage,
  changeRequestsApi,
  operationConfigsApi,
  ticketPricesApi,
  ticketProductsApi,
  type AnnouncementResponse,
  type ChangeRequestResponse,
  type ChangeRequestType,
  type OperationConfigResponse,
  type Page,
  type TicketPriceResponse,
  type TicketProductResponse,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { lineCode } from "@/lib/network";
import { operationsKeys } from "@/lib/operations.queries";
import { fmtInstant } from "@/lib/query-sync";
import { ticketKeys } from "@/lib/catalogs";
import { approvalsStore, type Approval, type ApprovalType } from "@/stores/admin";
import { linesStore } from "@/stores/metro";
import {
  ANNOUNCEMENTS_KEY,
  scopeLabel,
  toAnnouncement,
} from "@/pages/notifications/notifications.service";
import { SEVERITY_LABELS } from "@/pages/notifications/notifications.constants";
import type { ApprovalDecisionStatus } from "@/pages/approvals/approvals.types";

export const CHANGE_REQUESTS_KEY = ["change-requests"] as const;

// Hộp phê duyệt gom các bản ghi backend có luồng duyệt riêng.
export const approvalId = (type: ApprovalType, sourceId: number | string) => `${type}:${sourceId}`;

const status = (s: string): Approval["status"] | null => {
  if (s === "PENDING_APPROVAL") return "PENDING";
  if (s === "REJECTED") return "REJECTED";
  if (s === "DRAFT") return null;
  return "APPROVED";
};

const money = (n: number) => `${n.toLocaleString("vi-VN")} VND`;
const hours = (c: Pick<OperationConfigResponse, "startTime" | "endTime">) =>
  `${c.startTime.slice(0, 5)} – ${c.endTime.slice(0, 5)}`;
const dmy = (d: string | null) => (d ? d.split("-").reverse().join("/") : "không thời hạn");

function fromConfig(c: OperationConfigResponse, all: OperationConfigResponse[]): Approval | null {
  const s = status(c.status);
  if (!s) return null;
  const current = all.find((x) => x.lineId === c.lineId && x.status === "ACTIVE" && x.id !== c.id);
  const row = (field: string, f: (x: OperationConfigResponse) => string) => ({
    field,
    old: current ? f(current) : "—",
    new: f(c),
  });
  return {
    id: approvalId("OPERATION", c.id),
    type: "OPERATION",
    sourceId: c.id,
    title: `Cấu hình vận hành ${lineCode(String(c.lineId))} v${c.version}`,
    by: c.createdBy,
    at: c.submittedAt ?? c.createdAt,
    status: s,
    reason: c.rejectionReason ?? undefined,
    decidedBy: c.approvedBy,
    changes: [
      row("Giờ vận hành", hours),
      row("Giãn cách", (x) => `${x.headwayMinutes} phút`),
      row("Số đoàn tàu", (x) => String(x.numberOfTrains)),
      row(
        "Thời gian chạy / quay đầu",
        (x) => `${x.runningTimeMinutes} / ${x.turnaroundTimeMinutes ?? 0} phút`,
      ),
      row("Hiệu lực", (x) => `${dmy(x.effectiveFrom)} → ${dmy(x.effectiveTo)}`),
    ],
  };
}

function fromPrice(p: TicketPriceResponse, products: TicketProductResponse[]): Approval | null {
  const s = status(p.status);
  if (!s) return null;
  const product = products.find((x) => x.id === p.productId);
  return {
    id: approvalId("TICKET_PRICE", p.id),
    type: "TICKET_PRICE",
    sourceId: p.id,
    title: `Giá vé ${product?.name ?? p.productCode}`,
    by: p.createdBy,
    at: p.submittedAt ?? p.effectiveFrom,
    status: s,
    reason: p.rejectionReason ?? undefined,
    decidedBy: p.approvedBy,
    changes: [
      { field: "Giá", old: product ? money(product.priceVnd) : "—", new: money(p.priceVnd) },
      { field: "Áp dụng từ", old: "—", new: fmtInstant(p.effectiveFrom) },
    ],
  };
}

function fromAnnouncement(raw: AnnouncementResponse): Approval | null {
  const s = status(raw.status);
  if (!s) return null;
  const a = toAnnouncement(raw);
  const added = (field: string, value: string) => ({ field, old: "—", new: value });
  return {
    id: approvalId("ANNOUNCEMENT", raw.id),
    type: "ANNOUNCEMENT",
    sourceId: raw.id,
    title: `Thông báo: ${a.title}`,
    by: a.createdBy,
    at: a.updatedAt,
    status: s,
    reason: a.rejectionReason ?? undefined,
    decidedBy: a.approvedBy,
    changes: [
      added("Nội dung", a.content),
      added("Mức độ", SEVERITY_LABELS[a.severity]),
      added("Phạm vi", scopeLabel(a)),
      added(
        "Hiệu lực",
        `${fmtInstant(a.startsAt)} → ${a.endsAt ? fmtInstant(a.endsAt) : "không thời hạn"}`,
      ),
    ],
  };
}

export function fromChangeRequest(request: ChangeRequestResponse): Approval {
  return {
    id: approvalId(request.type, request.id),
    type: request.type,
    sourceId: request.id,
    title:
      request.type === "STUDENT_POLICY"
        ? "Thay đổi chính sách xác nhận sinh viên"
        : `Thay đổi tham số ${request.targetKey}`,
    summary: request.summary,
    by: request.proposedBy,
    at: request.proposedAt,
    status: request.status,
    reason: request.reviewNote ?? undefined,
    decidedBy: request.reviewedBy,
    changes: [],
  };
}

async function fetchAllChangeRequests(type: ChangeRequestType) {
  const size = 100;
  const first = await changeRequestsApi.list({ type, page: 0, size });
  const pages: Page<ChangeRequestResponse>[] = [first];
  for (let page = 1; page < first.page.totalPages; page++) {
    pages.push(await changeRequestsApi.list({ type, page, size }));
  }
  return pages.flatMap((page) => page.content);
}

/**
 * Tải đề xuất backend của các loại người dùng được phép xem, rồi hợp nhất trong hộp duyệt.
 */
export function useApprovalsData() {
  const { hasPermission } = useAuth();
  const canOps = hasPermission("OPERATION_APPROVE") || hasPermission("OPERATION_MANAGE");
  const canFare = hasPermission("FARE_APPROVE") || hasPermission("FARE_MANAGE");
  const canAnnounce = hasPermission("ANNOUNCEMENT_APPROVE") || hasPermission("ANNOUNCEMENT_MANAGE");
  const canStudentPolicy =
    hasPermission("STUDENT_POLICY_APPROVE") || hasPermission("STUDENT_POLICY_MANAGE");
  const canSystemParams =
    hasPermission("SYSTEM_PARAM_APPROVE") || hasPermission("SYSTEM_PARAM_MANAGE");
  const [configs, prices, products, announcements, studentRequests, systemParamRequests] =
    useQueries({
      queries: [
        {
          queryKey: operationsKeys.configs,
          queryFn: () => operationConfigsApi.list(),
          enabled: canOps,
          retry: false,
        },
        {
          queryKey: [...ticketKeys.prices, "approvals"],
          queryFn: () => ticketPricesApi.list({ size: 100 }),
          enabled: canFare,
          retry: false,
        },
        {
          queryKey: ticketKeys.products,
          queryFn: ticketProductsApi.all,
          enabled: canFare,
          retry: false,
        },
        {
          queryKey: ANNOUNCEMENTS_KEY,
          queryFn: () => announcementsApi.list(),
          enabled: canAnnounce,
          retry: false,
        },
        {
          queryKey: [...CHANGE_REQUESTS_KEY, "STUDENT_POLICY"],
          queryFn: () => fetchAllChangeRequests("STUDENT_POLICY"),
          enabled: canStudentPolicy,
          retry: false,
        },
        {
          queryKey: [...CHANGE_REQUESTS_KEY, "SYSTEM_PARAM"],
          queryFn: () => fetchAllChangeRequests("SYSTEM_PARAM"),
          enabled: canSystemParams,
          retry: false,
        },
      ],
    });
  const lines = linesStore.use();

  useEffect(() => {
    const list = [
      ...(configs.data ?? []).map((c) => fromConfig(c, configs.data ?? [])),
      ...(prices.data?.content ?? []).map((p) => fromPrice(p, products.data ?? [])),
      ...(announcements.data ?? []).map(fromAnnouncement),
      ...(studentRequests.data ?? []).map(fromChangeRequest),
      ...(systemParamRequests.data ?? []).map(fromChangeRequest),
    ]
      .filter((approval): approval is Approval => !!approval)
      .sort((a, b) => b.at.localeCompare(a.at));
    approvalsStore.set(() => list);
  }, [
    configs.data,
    lines,
    prices.data?.content,
    products.data,
    announcements.data,
    studentRequests.data,
    systemParamRequests.data,
  ]);

  const queries = [configs, prices, announcements, studentRequests, systemParamRequests];
  const error = queries.find((query) => query.error)?.error;
  return {
    loading: queries.some((query) => query.isPending && query.fetchStatus !== "idle"),
    loadError: error ? apiErrorMessage(error) : "",
    canDecide: {
      OPERATION: hasPermission("OPERATION_APPROVE"),
      TICKET_PRICE: hasPermission("FARE_APPROVE"),
      ANNOUNCEMENT: hasPermission("ANNOUNCEMENT_APPROVE"),
      STUDENT_POLICY: hasPermission("STUDENT_POLICY_APPROVE"),
      SYSTEM_PARAM: hasPermission("SYSTEM_PARAM_APPROVE"),
    } satisfies Record<ApprovalType, boolean>,
  };
}

export const sourceKey = (type: ApprovalType) =>
  type === "OPERATION"
    ? operationsKeys.configs
    : type === "TICKET_PRICE"
      ? ticketKeys.prices
      : type === "ANNOUNCEMENT"
        ? ANNOUNCEMENTS_KEY
        : CHANGE_REQUESTS_KEY;

export async function applyApprovalDecision(
  approval: Approval,
  decision: ApprovalDecisionStatus,
  reason?: string,
) {
  const approved = decision === "APPROVED";
  if (approval.type === "STUDENT_POLICY" || approval.type === "SYSTEM_PARAM") {
    if (approved) await changeRequestsApi.approve(String(approval.sourceId));
    else await changeRequestsApi.reject(String(approval.sourceId), reason!);
    return;
  }
  const id = Number(approval.sourceId);
  if (approval.type === "OPERATION")
    await (approved ? operationConfigsApi.approve(id) : operationConfigsApi.reject(id, reason!));
  else if (approval.type === "TICKET_PRICE")
    await (approved ? ticketPricesApi.approve(id) : ticketPricesApi.reject(id, reason!));
  else await (approved ? announcementsApi.approve(id) : announcementsApi.reject(id, reason!));
}
