import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ReasonDialog } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useUserNames } from "@/hooks/use-user-names";
import { apiErrorMessage, workRequestsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { navGroups } from "@/components/layout/nav.config";
import type { WorkRequest } from "@/stores/requests";
import { WORK_REQUESTS_KEY } from "@/pages/approvals/hooks/useWorkRequests";
import {
  WorkPriorityBadge,
  WorkStatusBadge,
} from "@/pages/approvals/components/WorkRequestListSection";
import {
  WORK_CATEGORY_LABELS,
  WORK_CATEGORY_ROUTE,
} from "@/pages/approvals/work-requests.constants";
import { isOverdue } from "@/pages/approvals/work-requests.service";

type PendingAction = "ask" | "respond" | "resolve" | "decline" | "reopen" | null;

const screenLabel = (to: string) =>
  navGroups.flatMap((group) => group.items).find((item) => item.to === to)?.label ?? to;

export function WorkRequestDetailSheet({
  request,
  onClose,
}: {
  request: WorkRequest | null;
  onClose: () => void;
}) {
  const { can } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const nameOf = useUserNames();
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [busy, setBusy] = useState(false);
  const handler = can("workRequest.handle");
  const requester = can("workRequest.create");
  const id = request?.id ?? "";
  const status = request?.status;
  const screen = request && WORK_CATEGORY_ROUTE[request.category];

  const run = async (label: string, action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: WORK_REQUESTS_KEY });
      toast.success(label);
      setPendingAction(null);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const goToScreen = () => {
    if (screen) navigate({ to: screen.to, search: screen.tab ? { tab: screen.tab } : {} } as never);
  };

  return (
    <>
      <Sheet open={!!request} onOpenChange={(open) => !open && onClose()}>
        <SheetContent className="overflow-y-auto sm:max-w-xl">
          {request && (
            <>
              <SheetHeader>
                <SheetTitle>{request.title}</SheetTitle>
                <SheetDescription>
                  {request.id} · {WORK_CATEGORY_LABELS[request.category]} ·{" "}
                  {nameOf(request.createdBy)} gửi lúc {request.createdAt}
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-5 py-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <WorkStatusBadge status={request.status} />
                  <WorkPriorityBadge priority={request.priority} />
                  {request.dueDate && (
                    <span
                      className={isOverdue(request) ? "text-destructive" : "text-muted-foreground"}
                    >
                      Hạn {request.dueDate}
                      {isOverdue(request) && " (quá hạn)"}
                    </span>
                  )}
                  {request.handledBy && (
                    <span className="text-muted-foreground">
                      · Xử lý: {nameOf(request.handledBy)}
                    </span>
                  )}
                </div>

                <p className="whitespace-pre-wrap">{request.description}</p>

                {request.infoRequest && (
                  <p className="rounded-lg border border-accent/40 bg-accent/10 p-3">
                    <span className="font-medium">Cần bổ sung: </span>
                    {request.infoRequest}
                  </p>
                )}
                {request.managerResponse && (
                  <p className="rounded-lg border bg-muted/40 p-3">
                    <span className="font-medium">Manager phản hồi: </span>
                    {request.managerResponse}
                  </p>
                )}
                {request.resolution && (
                  <p className="rounded-lg border bg-muted/40 p-3">
                    <span className="font-medium">
                      {status === "DECLINED" ? "Lý do không thực hiện: " : "Kết quả: "}
                    </span>
                    {request.resolution}
                  </p>
                )}
                {request.reopenReason && (
                  <p className="rounded-lg border bg-muted/40 p-3">
                    <span className="font-medium">Lý do mở lại: </span>
                    {request.reopenReason}
                  </p>
                )}

                {handler && status === "IN_PROGRESS" && screen && (
                  <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
                    <p className="mb-2">
                      Màn hình liên quan: <b>{screenLabel(screen.to)}</b>
                    </p>
                    <Button size="sm" onClick={goToScreen}>
                      <ExternalLink className="h-4 w-4" />
                      Mở {screenLabel(screen.to)}
                    </Button>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {handler && status === "OPEN" && (
                    <Button
                      disabled={busy}
                      onClick={() => void run("Đã nhận xử lý", () => workRequestsApi.start(id))}
                    >
                      Nhận xử lý
                    </Button>
                  )}
                  {handler && status === "IN_PROGRESS" && (
                    <>
                      <Button disabled={busy} onClick={() => setPendingAction("resolve")}>
                        Báo hoàn thành
                      </Button>
                      <Button
                        disabled={busy}
                        variant="outline"
                        onClick={() => setPendingAction("ask")}
                      >
                        Cần Manager bổ sung
                      </Button>
                    </>
                  )}
                  {handler &&
                    (status === "OPEN" || status === "IN_PROGRESS" || status === "NEEDS_INFO") && (
                      <Button
                        disabled={busy}
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => setPendingAction("decline")}
                      >
                        Không thực hiện
                      </Button>
                    )}
                  {requester && status === "NEEDS_INFO" && (
                    <Button disabled={busy} onClick={() => setPendingAction("respond")}>
                      Bổ sung thông tin
                    </Button>
                  )}
                  {requester && status === "RESOLVED" && (
                    <>
                      <Button
                        disabled={busy}
                        onClick={() =>
                          void run("Đã xác nhận hoàn thành", () => workRequestsApi.confirm(id))
                        }
                      >
                        Xác nhận hoàn thành
                      </Button>
                      <Button
                        disabled={busy}
                        variant="outline"
                        onClick={() => setPendingAction("reopen")}
                      >
                        Chưa đạt, mở lại
                      </Button>
                    </>
                  )}
                  {requester && status === "DECLINED" && (
                    <Button
                      disabled={busy}
                      variant="outline"
                      onClick={() => setPendingAction("reopen")}
                    >
                      Mở lại yêu cầu
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <ReasonDialog
        open={pendingAction === "ask"}
        title="Cần Manager bổ sung"
        fieldLabel="Thông tin cần bổ sung"
        confirmLabel="Gửi yêu cầu"
        onClose={() => setPendingAction(null)}
        onConfirm={(text) =>
          void run("Đã gửi yêu cầu bổ sung", () => workRequestsApi.askForInfo(id, text))
        }
      />
      <ReasonDialog
        open={pendingAction === "respond"}
        title="Bổ sung thông tin"
        fieldLabel="Thông tin bổ sung"
        confirmLabel="Gửi bổ sung"
        onClose={() => setPendingAction(null)}
        onConfirm={(text) =>
          void run("Đã bổ sung thông tin", () => workRequestsApi.respond(id, text))
        }
      />
      <ReasonDialog
        open={pendingAction === "resolve"}
        title="Báo hoàn thành"
        fieldLabel="Kết quả xử lý"
        confirmLabel="Báo hoàn thành"
        onClose={() => setPendingAction(null)}
        onConfirm={(text) => void run("Đã báo hoàn thành", () => workRequestsApi.resolve(id, text))}
      />
      <ReasonDialog
        open={pendingAction === "decline"}
        title="Không thực hiện yêu cầu"
        confirmLabel="Xác nhận"
        onClose={() => setPendingAction(null)}
        onConfirm={(text) =>
          void run("Đã từ chối yêu cầu", () => workRequestsApi.decline(id, text))
        }
      />
      <ReasonDialog
        open={pendingAction === "reopen"}
        title="Mở lại yêu cầu"
        confirmLabel="Mở lại"
        onClose={() => setPendingAction(null)}
        onConfirm={(text) => void run("Đã mở lại yêu cầu", () => workRequestsApi.reopen(id, text))}
      />
    </>
  );
}
