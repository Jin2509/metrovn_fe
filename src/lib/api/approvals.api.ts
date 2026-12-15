import { apiRequest } from "./client";
import { V1, seg } from "./path";
import type {
  ChangeRequestResponse,
  ChangeRequestStatus,
  ChangeRequestType,
  Page,
  PageQuery,
  WorkRequestCategory,
  WorkRequestPriority,
  WorkRequestQuery,
  WorkRequestResponse,
  WorkRequestStatus,
} from "./types";

const ADMIN = `${V1}/admin`;

export const changeRequestsApi = {
  list: (query: PageQuery & { type?: ChangeRequestType; status?: ChangeRequestStatus } = {}) =>
    apiRequest<Page<ChangeRequestResponse>>(`${ADMIN}/change-requests`, { query }),
  approve: (id: string, note?: string) =>
    apiRequest<ChangeRequestResponse>(`${ADMIN}/change-requests/${seg(id)}/approve`, {
      method: "POST",
      body: note ? { note } : {},
    }),
  reject: (id: string, reason: string) =>
    apiRequest<ChangeRequestResponse>(`${ADMIN}/change-requests/${seg(id)}/reject`, {
      method: "POST",
      body: { reason },
    }),
  cancel: (id: string) =>
    apiRequest<ChangeRequestResponse>(`${ADMIN}/change-requests/${seg(id)}/cancel`, {
      method: "POST",
    }),
};

export const workRequestsApi = {
  list: (query: WorkRequestQuery = {}) =>
    apiRequest<Page<WorkRequestResponse>>(`${ADMIN}/work-requests`, { query }),
  create: (body: {
    category: WorkRequestCategory;
    title: string;
    description: string;
    priority: WorkRequestPriority;
    dueDate?: string;
  }) => apiRequest<WorkRequestResponse>(`${ADMIN}/work-requests`, { method: "POST", body }),
  start: (id: string) =>
    apiRequest<WorkRequestResponse>(`${ADMIN}/work-requests/${seg(id)}/start`, { method: "POST" }),
  askForInfo: (id: string, text: string) =>
    apiRequest<WorkRequestResponse>(`${ADMIN}/work-requests/${seg(id)}/request-info`, {
      method: "POST",
      body: { text },
    }),
  respond: (id: string, text: string) =>
    apiRequest<WorkRequestResponse>(`${ADMIN}/work-requests/${seg(id)}/respond`, {
      method: "POST",
      body: { text },
    }),
  resolve: (id: string, text: string) =>
    apiRequest<WorkRequestResponse>(`${ADMIN}/work-requests/${seg(id)}/resolve`, {
      method: "POST",
      body: { text },
    }),
  decline: (id: string, text: string) =>
    apiRequest<WorkRequestResponse>(`${ADMIN}/work-requests/${seg(id)}/decline`, {
      method: "POST",
      body: { text },
    }),
  confirm: (id: string) =>
    apiRequest<WorkRequestResponse>(`${ADMIN}/work-requests/${seg(id)}/confirm`, {
      method: "POST",
    }),
  reopen: (id: string, text: string) =>
    apiRequest<WorkRequestResponse>(`${ADMIN}/work-requests/${seg(id)}/reopen`, {
      method: "POST",
      body: { text },
    }),
};
