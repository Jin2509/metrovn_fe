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
import { apiErrorMessage, ticketProductsApi, type ProductStatus } from "@/lib/api";
import { ticketKeys } from "@/lib/catalogs";
import { ticketTypesStore } from "@/stores/admin";
import {
  PER_KM_MAX,
  validateSingleJourney,
  type SingleJourneyDraft,
  type SingleJourneyErrors,
} from "@/pages/tickets/single-journey";

const empty = (): SingleJourneyDraft => ({
  code: "",
  name: "",
  farePerKm: "",
  description: "",
  status: "ACTIVE",
});

/**
 * Tạo loại vé lượt (giá = quãng đường × đơn giá/km). Backend tự đặt thời lượng, giá hiển thị
 * (= giá tối thiểu) và tạo tham số FARE_PER_KM_<mã>. Cần FARE_MANAGE.
 */
export function SingleJourneyDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return <SingleJourneyForm onClose={onClose} />;
}

function SingleJourneyForm({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const products = ticketTypesStore.use();
  const [d, setD] = useState<SingleJourneyDraft>(empty);
  const [errors, setErrors] = useState<SingleJourneyErrors>({});
  const [pending, setPending] = useState(false);
  const { ref, focusFirstInvalid } = useFocusFirstInvalid<HTMLFormElement>();
  const update = (patch: Partial<SingleJourneyDraft>) => setD((prev) => ({ ...prev, ...patch }));

  const submit = async () => {
    const next = validateSingleJourney(
      d,
      products.map((p) => p.code),
    );
    setErrors(next);
    if (Object.keys(next).length) return focusFirstInvalid();
    setPending(true);
    try {
      const created = await ticketProductsApi.create({
        code: d.code.trim().toUpperCase(),
        name: d.name.trim(),
        description: d.description.trim() || undefined,
        status: d.status,
        singleJourney: true,
        farePerKmVnd: Number(d.farePerKm),
      });
      toast.success(`Đã tạo vé lượt ${created.name}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ticketKeys.products }),
        queryClient.invalidateQueries({ queryKey: ticketKeys.fares }),
      ]);
      onClose();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Thêm vé lượt</DialogTitle>
          <DialogDescription>
            Giá vé = quãng đường × đơn giá/km, làm tròn lên và không thấp hơn giá tối thiểu. Vé lượt
            không có thời hạn và không đề xuất giá; đổi giá bằng nút Đổi đơn giá.
          </DialogDescription>
        </DialogHeader>
        <form
          ref={ref}
          id="single-journey-form"
          noValidate
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!pending) void submit();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="sj-code">Mã loại vé *</Label>
            <Input
              id="sj-code"
              maxLength={30}
              value={d.code}
              onChange={(e) => update({ code: e.target.value })}
              {...fieldErrorProps("sj-code", errors.code)}
            />
            <FieldError fieldId="sj-code">{errors.code}</FieldError>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sj-name">Tên loại vé *</Label>
            <Input
              id="sj-name"
              maxLength={100}
              value={d.name}
              onChange={(e) => update({ name: e.target.value })}
              {...fieldErrorProps("sj-name", errors.name)}
            />
            <FieldError fieldId="sj-name">{errors.name}</FieldError>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sj-perkm">Đơn giá/km (VND) *</Label>
            <Input
              id="sj-perkm"
              type="number"
              min={1}
              max={PER_KM_MAX}
              value={d.farePerKm}
              onChange={(e) => update({ farePerKm: e.target.value })}
              {...fieldErrorProps("sj-perkm", errors.farePerKm)}
            />
            <FieldError fieldId="sj-perkm">{errors.farePerKm}</FieldError>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sj-status">Trạng thái</Label>
            <Select value={d.status} onValueChange={(v) => update({ status: v as ProductStatus })}>
              <SelectTrigger id="sj-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ACTIVE">Đang bán</SelectItem>
                <SelectItem value="INACTIVE">Ngừng bán</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="sj-desc">Mô tả</Label>
            <Textarea
              id="sj-desc"
              rows={3}
              maxLength={2000}
              value={d.description}
              onChange={(e) => update({ description: e.target.value })}
            />
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" form="single-journey-form" disabled={pending}>
            {pending ? "Đang tạo…" : "Tạo vé lượt"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
