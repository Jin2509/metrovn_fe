import {
  Download,
  FileSpreadsheet,
  FileText,
  ImageDown,
  Printer,
  type LucideIcon,
} from "lucide-react";
import { LoadState } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  GROUP_OPTIONS,
  KIND_LABEL,
  svgDataUrl,
  viDate,
  type ReportGroup,
  type ReportKind,
} from "@/pages/reports/report-export";
import {
  isChartFormat,
  useReportExport,
  type ExportFormat,
  type ExportInit,
} from "@/pages/reports/hooks/useReportExport";

const FORMATS: {
  group: string;
  items: { value: ExportFormat; icon: LucideIcon; title: string; hint: string }[];
}[] = [
  {
    group: "Biểu đồ",
    items: [
      {
        value: "png",
        icon: ImageDown,
        title: "Ảnh biểu đồ (PNG)",
        hint: "Chèn vào slide, tài liệu hoặc tin nhắn",
      },
      {
        value: "print",
        icon: Printer,
        title: "PDF có biểu đồ",
        hint: "Biểu đồ kèm bảng số liệu; chọn “Lưu thành PDF” khi in",
      },
    ],
  },
  {
    group: "Số liệu",
    items: [
      {
        value: "xlsx",
        icon: FileSpreadsheet,
        title: "Excel",
        hint: "Bảng số liệu để tính toán tiếp",
      },
      { value: "pdf", icon: FileText, title: "PDF bảng", hint: "Bảng số liệu do hệ thống tạo" },
    ],
  },
];

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">{label}</p>
      <Tabs value={value} onValueChange={(v) => onChange(v as T)}>
        <TabsList aria-label={label} className="flex h-auto w-full flex-wrap">
          {options.map(([v, text]) => (
            <TabsTrigger key={v} value={v} className="flex-1">
              {text}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  );
}

/** Hộp thoại xuất báo cáo: chọn báo cáo, cách nhóm và định dạng; xem trước biểu đồ trước khi tải. */
export function ExportDialog({
  init,
  from,
  to,
  kinds,
  onClose,
}: {
  /** null: đóng. */
  init: ExportInit | null;
  from: string;
  to: string;
  kinds: ReportKind[];
  onClose: () => void;
}) {
  if (!init) return null;
  return (
    <ExportForm
      key={`${init.kind}-${init.group}`}
      init={init}
      from={from}
      to={to}
      kinds={kinds}
      onClose={onClose}
    />
  );
}

function ExportForm({
  init,
  from,
  to,
  kinds,
  onClose,
}: {
  init: ExportInit;
  from: string;
  to: string;
  kinds: ReportKind[];
  onClose: () => void;
}) {
  const x = useReportExport({ init, from, to, kinds, onDone: onClose });
  const chart = isChartFormat(x.format);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Xuất báo cáo</DialogTitle>
          <DialogDescription>
            Kỳ báo cáo {viDate(from)} – {viDate(to)}. Đổi kỳ ở đầu trang Báo cáo.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <div className="space-y-5">
            {x.kinds.length > 1 && (
              <Segmented<ReportKind>
                label="Báo cáo"
                value={x.kind}
                onChange={x.setKind}
                options={x.kinds.map((k) => [k, KIND_LABEL[k]])}
              />
            )}
            <Segmented<ReportGroup>
              label="Nhóm theo"
              value={x.group}
              onChange={x.setGroup}
              options={GROUP_OPTIONS[x.kind]}
            />

            <fieldset className="space-y-3">
              <legend className="mb-1.5 text-sm font-medium">Định dạng</legend>
              <RadioGroup
                value={x.format}
                onValueChange={(v) => x.setFormat(v as ExportFormat)}
                className="gap-3"
              >
                {FORMATS.map((section) => (
                  <div key={section.group} className="space-y-2">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      {section.group}
                    </p>
                    {section.items.map(({ value, icon: Icon, title, hint }) => (
                      <Label
                        key={value}
                        htmlFor={`export-${value}`}
                        className={cn(
                          "flex cursor-pointer items-start gap-3 rounded-lg border p-3 font-normal transition-colors",
                          "hover:bg-muted/50 has-[:checked]:border-primary has-[:checked]:bg-primary/5",
                        )}
                      >
                        <RadioGroupItem id={`export-${value}`} value={value} className="mt-0.5" />
                        <Icon
                          className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                          aria-hidden
                        />
                        <span className="space-y-0.5">
                          <span className="block text-sm font-medium">{title}</span>
                          <span className="block text-xs text-muted-foreground">{hint}</span>
                        </span>
                      </Label>
                    ))}
                  </div>
                ))}
              </RadioGroup>
            </fieldset>
          </div>

          <div className="min-w-0 space-y-2">
            <p className="text-sm font-medium">
              {chart ? "Xem trước" : "Nội dung file"}
              <span className="ml-2 font-normal text-muted-foreground">{x.title}</span>
            </p>
            <div className="flex min-h-72 items-center justify-center rounded-lg border bg-muted/30 p-3">
              {x.error || x.loading ? (
                <LoadState loading={x.loading} error={x.error} onRetry={x.retry} />
              ) : chart && x.preview ? (
                <img
                  src={svgDataUrl(x.preview.svg)}
                  alt={`Xem trước: ${x.title}`}
                  className="w-full rounded-md bg-white shadow-sm"
                />
              ) : (
                x.report && (
                  <div className="space-y-1 text-center text-sm">
                    <p className="font-medium">{x.title}</p>
                    <p className="text-muted-foreground">
                      {x.report.rows.length.toLocaleString("vi-VN")} dòng số liệu ·{" "}
                      {x.format === "xlsx" ? "Excel (.xlsx)" : "PDF (.pdf)"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Muốn kèm biểu đồ, chọn định dạng trong nhóm Biểu đồ.
                    </p>
                  </div>
                )
              )}
            </div>
            {chart && (
              <p className="text-xs text-muted-foreground">
                Biểu đồ dựng từ số liệu đang hiển thị. Lượt xem báo cáo được ghi vào nhật ký thao
                tác; chỉ bản Excel/PDF bảng ghi thêm lượt xuất.
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button onClick={() => void x.run()} disabled={!x.canRun}>
            {x.format === "print" ? (
              <Printer className="h-4 w-4" aria-hidden />
            ) : (
              <Download className="h-4 w-4" aria-hidden />
            )}
            {x.busy ? "Đang xuất…" : x.format === "print" ? "Mở bản in" : "Tải xuống"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
