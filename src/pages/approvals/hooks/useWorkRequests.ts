import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth, type Role } from "@/lib/auth";
import { apiErrorMessage, workRequestsApi, type Page, type WorkRequestResponse } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import type { WORK_FILTER_OPTIONS } from "@/pages/approvals/work-requests.constants";
import { isClosed, waitingOn } from "@/pages/approvals/work-requests.service";

export type WorkFilter = (typeof WORK_FILTER_OPTIONS)[number]["value"];
export const WORK_REQUESTS_KEY = ["work-requests"] as const;

async function fetchAllWorkRequests() {
  const size = 100;
  const first = await workRequestsApi.list({ page: 0, size });
  const pages: Page<WorkRequestResponse>[] = [first];
  for (let page = 1; page < first.page.totalPages; page++) {
    pages.push(await workRequestsApi.list({ page, size }));
  }
  return pages.flatMap((page) => page.content);
}

export function useWorkRequestsData() {
  const { user, hasPermission } = useAuth();
  const query = useQuery({
    queryKey: [...WORK_REQUESTS_KEY, user?.id],
    queryFn: fetchAllWorkRequests,
    enabled: hasPermission("WORK_REQUEST_VIEW"),
    retry: false,
  });
  return {
    requests: query.data ?? [],
    loading: query.isPending && query.fetchStatus !== "idle",
    loadError: query.error ? apiErrorMessage(query.error) : "",
  };
}

/** Yêu cầu đang mở nằm trên URL (`?request=`) để dẫn link thẳng tới, vd. từ banner đang xử lý. */
export function useSelectedRequest() {
  const { request } = useSearch({ strict: false }) as { request?: string };
  const navigate = useNavigate();
  const select = (id: string | null) =>
    navigate({
      to: ".",
      search: (prev: Record<string, unknown>) => ({ ...prev, request: id ?? undefined }),
      replace: true,
    } as never);
  return { selectedId: request ?? null, select };
}

export function useWorkRequests(role: Role) {
  const { requests: list, loading, loadError } = useWorkRequestsData();
  const [filter, setFilter] = useState<WorkFilter>("WAITING_ME");
  const [formOpen, setFormOpen] = useState(false);
  const { selectedId, select } = useSelectedRequest();

  const rows = list.filter((request) => {
    if (filter === "ALL") return true;
    if (filter === "ACTIVE") return !isClosed(request.status);
    if (filter === "WAITING_ME") return waitingOn(request) === role;
    return request.status === filter;
  });

  return {
    rows,
    filter,
    setFilter,
    formOpen,
    setFormOpen,
    selected: list.find((request) => request.id === selectedId) ?? null,
    select,
    loading,
    loadError,
  };
}
