import { ClipboardList, FileCheck2, Inbox, Plus, Send } from "lucide-react";
import { AppShell, PageTabs, type PageTab } from "@/components/app-shell";
import { LoadState, ReasonDialog } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { useAuth, type Role } from "@/lib/auth";
import { PoliciesPanel } from "@/pages/policies";
import { ApprovalDetailSheet } from "@/pages/approvals/components/ApprovalDetailSheet";
import { ApprovalListSection } from "@/pages/approvals/components/ApprovalListSection";
import { ApprovalTypeTabs } from "@/pages/approvals/components/ApprovalTypeTabs";
import { WorkRequestDetailSheet } from "@/pages/approvals/components/WorkRequestDetailSheet";
import { WorkRequestFormDialog } from "@/pages/approvals/components/WorkRequestFormDialog";
import { WorkRequestListSection } from "@/pages/approvals/components/WorkRequestListSection";
import { useApprovals } from "@/pages/approvals/hooks/useApprovals";
import { useWorkRequests } from "@/pages/approvals/hooks/useWorkRequests";

/**
 * Hộp phê duyệt và yêu cầu công việc.
 * - Manager: duyệt đề xuất của Admin · gửi yêu cầu cho Admin · xem chính sách đang áp dụng.
 * - Admin: xử lý yêu cầu từ Manager · theo dõi đề xuất mình đã gửi (chỉ xem, không tự duyệt).
 */
function ApprovalInboxPanel({ role }: { role: "MANAGER" | "ADMIN" }) {
  const manager = role === "MANAGER";
  const {
    rows,
    tab,
    setTab,
    status,
    setStatus,
    selected,
    setSelected,
    rejectOpen,
    setRejectOpen,
    pending,
    decide,
    cancelSelected,
    canCancel,
    loading,
    loadError,
    canDecide,
  } = useApprovals(manager ? "PENDING" : "ALL");

  return (
    <>
      <LoadState loading={loading} error={loadError} />
      <ApprovalTypeTabs value={tab} onValueChange={setTab} />
      <ApprovalListSection
        title={manager ? "Đề xuất chờ bạn duyệt" : "Đề xuất đã gửi Manager"}
        description={
          manager
            ? "Đề xuất cấu hình, giá vé, thông báo, chính sách sinh viên và tham số do Admin gửi."
            : "Theo dõi kết quả duyệt các đề xuất bạn đã gửi Manager."
        }
        rows={rows}
        status={status}
        onStatusChange={setStatus}
        onSelect={setSelected}
      />
      <ApprovalDetailSheet
        approval={selected}
        canDecide={selected ? canDecide[selected.type] : false}
        canCancel={selected ? canCancel(selected) : false}
        pending={pending}
        onClose={() => setSelected(null)}
        onApprove={() => void decide("APPROVED")}
        onReject={() => setRejectOpen(true)}
        onCancel={() => void cancelSelected()}
      />
      <ReasonDialog
        open={rejectOpen}
        title="Từ chối yêu cầu"
        confirmLabel="Từ chối"
        onClose={() => setRejectOpen(false)}
        onConfirm={(reason) => void decide("REJECTED", reason)}
      />
    </>
  );
}

function WorkRequestPanel({ role }: { role: "MANAGER" | "ADMIN" }) {
  const manager = role === "MANAGER";
  const { rows, filter, setFilter, formOpen, setFormOpen, selected, select, loading, loadError } =
    useWorkRequests(role);

  return (
    <>
      <LoadState loading={loading} error={loadError} />
      <WorkRequestListSection
        title={manager ? "Yêu cầu đã gửi Admin" : "Yêu cầu từ Manager"}
        description={
          manager
            ? "Theo dõi tiến độ và bổ sung thông tin khi Admin yêu cầu."
            : "Nhận việc, yêu cầu thông tin bổ sung, cập nhật kết quả hoặc từ chối."
        }
        rows={rows}
        filter={filter}
        onFilterChange={setFilter}
        onSelect={(request) => select(request.id)}
        action={
          manager && (
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="h-4 w-4" />
              Gửi yêu cầu
            </Button>
          )
        }
      />
      <WorkRequestDetailSheet request={selected} onClose={() => select(null)} />
      {manager && (
        <WorkRequestFormDialog open={formOpen} onOpenChange={setFormOpen} onCreated={select} />
      )}
    </>
  );
}

function tabsFor(roles: readonly Role[]): PageTab[] {
  const tabs: PageTab[] = [];
  if (roles.includes("MANAGER")) {
    tabs.push(
      {
        value: "inbox",
        label: "Cần tôi duyệt",
        icon: Inbox,
        content: <ApprovalInboxPanel role="MANAGER" />,
      },
      {
        value: "sent",
        label: "Yêu cầu gửi Admin",
        icon: Send,
        content: <WorkRequestPanel role="MANAGER" />,
      },
      {
        value: "policies",
        label: "Chính sách đang áp dụng",
        icon: FileCheck2,
        content: <PoliciesPanel />,
      },
    );
  }
  if (roles.includes("ADMIN")) {
    tabs.push(
      {
        value: "work",
        label: "Việc từ Manager",
        icon: ClipboardList,
        content: <WorkRequestPanel role="ADMIN" />,
      },
      {
        value: "proposals",
        label: "Đề xuất đã gửi",
        icon: Inbox,
        content: <ApprovalInboxPanel role="ADMIN" />,
      },
    );
  }
  return tabs;
}

export function ApprovalsPage() {
  const { roles } = useAuth();
  return (
    <AppShell title="Hộp yêu cầu">
      <PageTabs tabs={tabsFor(roles)} />
    </AppShell>
  );
}
