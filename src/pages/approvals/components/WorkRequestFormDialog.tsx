import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { FieldError } from "@/components/form-field";
import { fieldErrorProps, useFocusFirstInvalid } from "@/components/form-field.utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { apiErrorMessage, workRequestsApi } from "@/lib/api";
import type { WorkCategory, WorkPriority } from "@/stores/requests";
import { WORK_REQUESTS_KEY } from "@/pages/approvals/hooks/useWorkRequests";
import { WORK_CATEGORY_LABELS, WORK_PRIORITY } from "@/pages/approvals/work-requests.constants";
import { validateWorkRequest } from "@/pages/approvals/work-requests.service";

type Draft = {
  category: WorkCategory;
  title: string;
  description: string;
  priority: WorkPriority;
  dueDate: string;
};
const EMPTY: Draft = {
  category: "OTHER",
  title: "",
  description: "",
  priority: "NORMAL",
  dueDate: "",
};

/** Manager gửi yêu cầu cho Admin: mô tả tự do kèm tệp (bảng giá, công văn, ảnh chụp…). */
export function WorkRequestFormDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (id: string) => void;
}) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const [pending, setPending] = useState(false);
  const queryClient = useQueryClient();
  const { ref, focusFirstInvalid } = useFocusFirstInvalid<HTMLDivElement>();

  const close = () => {
    setDraft(EMPTY);
    setErrors({});
    onOpenChange(false);
  };

  const submit = async () => {
    const input = { ...draft, dueDate: draft.dueDate || undefined };
    const nextErrors = validateWorkRequest(input);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return focusFirstInvalid();
    setPending(true);
    try {
      const request = await workRequestsApi.create(input);
      await queryClient.invalidateQueries({ queryKey: WORK_REQUESTS_KEY });
      toast.success("Đã gửi yêu cầu cho Admin");
      close();
      onCreated(request.id);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Gửi yêu cầu cho Admin</DialogTitle>
          <DialogDescription>
            Theo dõi trạng thái xử lý tại đây. Nếu cần bổ sung thông tin, Admin sẽ gửi câu hỏi trong
            yêu cầu.
          </DialogDescription>
        </DialogHeader>
        <div ref={ref} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="wr-title">Tiêu đề</Label>
            <Input
              id="wr-title"
              value={draft.title}
              placeholder="vd. Cập nhật giá gửi xe theo bảng giá mới"
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              required
              {...fieldErrorProps("wr-title", errors.title)}
            />
            <FieldError fieldId="wr-title">{errors.title}</FieldError>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="wr-category">Nhóm</Label>
              <Select
                value={draft.category}
                onValueChange={(category) =>
                  setDraft({ ...draft, category: category as WorkCategory })
                }
              >
                <SelectTrigger id="wr-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(WORK_CATEGORY_LABELS) as WorkCategory[]).map((category) => (
                    <SelectItem key={category} value={category}>
                      {WORK_CATEGORY_LABELS[category]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wr-priority">Ưu tiên</Label>
              <Select
                value={draft.priority}
                onValueChange={(priority) =>
                  setDraft({ ...draft, priority: priority as WorkPriority })
                }
              >
                <SelectTrigger id="wr-priority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(WORK_PRIORITY) as WorkPriority[]).map((priority) => (
                    <SelectItem key={priority} value={priority}>
                      {WORK_PRIORITY[priority].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wr-due">Hạn xử lý</Label>
              <Input
                id="wr-due"
                type="date"
                value={draft.dueDate}
                onChange={(event) => setDraft({ ...draft, dueDate: event.target.value })}
                {...fieldErrorProps("wr-due", errors.dueDate)}
              />
              <FieldError fieldId="wr-due">{errors.dueDate}</FieldError>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wr-desc">Mô tả</Label>
            <Textarea
              id="wr-desc"
              rows={5}
              value={draft.description}
              placeholder="Cần làm gì, áp dụng từ khi nào, căn cứ nào…"
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              required
              {...fieldErrorProps("wr-desc", errors.description)}
            />
            <FieldError fieldId="wr-desc">{errors.description}</FieldError>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={close}>
            Hủy
          </Button>
          <Button disabled={pending} onClick={() => void submit()}>
            Gửi yêu cầu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
