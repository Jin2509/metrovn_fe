import { StatusBadge } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useUserNames } from "@/hooks/use-user-names";
import { useAuth } from "@/lib/auth";
import { fmtInstant } from "@/lib/query-sync";
import { approvalLabel, type Approval } from "@/stores/admin";
import { ApprovalChangesTable } from "@/pages/approvals/components/ApprovalChangesTable";

export function ApprovalDetailSheet({
  approval,
  canDecide: allowed,
  canCancel,
  pending,
  onClose,
  onApprove,
  onReject,
  onCancel,
}: {
  approval: Approval | null;
  /** Có quyền duyệt loại mục này trên backend. */
  canDecide: boolean;
  canCancel: boolean;
  pending: boolean;
  onClose: () => void;
  onApprove: () => void;
  onReject: () => void;
  onCancel: () => void;
}) {
  const { user } = useAuth();
  const nameOf = useUserNames();
  // Tách người đề xuất và người duyệt: không tự duyệt mục do chính mình gửi.
  const ownProposal = !!approval && !!user && approval.by === user.id;
  const canDecide = allowed && !ownProposal;

  return (
    <Sheet open={!!approval} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="overflow-y-auto sm:max-w-lg">
        {approval && (
          <>
            <SheetHeader>
              <SheetTitle>{approval.title}</SheetTitle>
            </SheetHeader>
            <div className="space-y-4 py-4 text-sm">
              <p className="text-muted-foreground">
                {approvalLabel[approval.type]} · gửi bởi {nameOf(approval.by)} lúc{" "}
                {fmtInstant(approval.at)}
              </p>
              {approval.summary && (
                <p className="whitespace-pre-wrap rounded-lg border bg-muted/40 p-3">
                  {approval.summary}
                </p>
              )}
              <ApprovalChangesTable changes={approval.changes} />
              <div className="flex items-center gap-2">
                <StatusBadge s={approval.status} />
                {approval.decidedBy && approval.status === "APPROVED" && (
                  <span className="text-muted-foreground">bởi {nameOf(approval.decidedBy)}</span>
                )}
              </div>
              {approval.reason && (
                <p
                  className={
                    approval.status === "REJECTED" ? "text-destructive" : "text-muted-foreground"
                  }
                >
                  {approval.type === "STUDENT_POLICY" || approval.type === "SYSTEM_PARAM"
                    ? "Ghi chú của Manager: "
                    : "Lý do từ chối: "}
                  {approval.reason}
                </p>
              )}
              {approval.status === "PENDING" && canDecide && (
                <div className="flex gap-2">
                  <Button disabled={pending} onClick={onApprove}>
                    Phê duyệt
                  </Button>
                  <Button variant="destructive" disabled={pending} onClick={onReject}>
                    Từ chối
                  </Button>
                </div>
              )}
              {approval.status === "PENDING" && ownProposal && (
                <p className="text-muted-foreground">
                  Bạn là người gửi đề xuất này nên không thể tự duyệt.
                </p>
              )}
              {approval.status === "PENDING" && canCancel && ownProposal && (
                <Button variant="outline" disabled={pending} onClick={onCancel}>
                  Rút đề xuất
                </Button>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
