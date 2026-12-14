import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ApiError,
  apiErrorMessage,
  reportsApi,
  type RevenueGroup,
  type TrafficGroup,
} from "@/lib/api";
import { REPORTS_KEY, downloadBlob, exportFileName } from "@/pages/reports/reports.service";
import {
  GROUP_OPTIONS,
  buildReportSvg,
  chartFileName,
  printSheet,
  reportTitle,
  svgToPng,
  type ReportGroup,
  type ReportKind,
} from "@/pages/reports/report-export";

/** Biểu đồ dựng ở trình duyệt; xlsx/pdf là bảng số liệu do backend tạo. */
export type ExportFormat = "png" | "print" | "xlsx" | "pdf";
export const isChartFormat = (f: ExportFormat) => f === "png" || f === "print";

export type ExportInit = { kind: ReportKind; group: ReportGroup };

export function useReportExport({
  init,
  from,
  to,
  kinds,
  onDone,
}: {
  init: ExportInit;
  from: string;
  to: string;
  /** Loại báo cáo tài khoản được xem. */
  kinds: ReportKind[];
  onDone: () => void;
}) {
  const [kind, setKindState] = useState<ReportKind>(init.kind);
  const [group, setGroup] = useState<ReportGroup>(init.group);
  const [format, setFormat] = useState<ExportFormat>("png");
  const [busy, setBusy] = useState(false);

  // Đổi loại báo cáo thì nhóm về mặc định của loại đó.
  const setKind = (next: ReportKind) => {
    setKindState(next);
    setGroup(GROUP_OPTIONS[next][0][0]);
  };

  // Cùng khoá với trang Báo cáo: nhóm đang xem trên trang có sẵn trong cache, không gọi lại.
  const query = useQuery({
    queryKey: [...REPORTS_KEY, kind, group, from, to],
    queryFn: () =>
      kind === "revenue"
        ? reportsApi.revenue({ from, to, groupBy: group as RevenueGroup })
        : reportsApi.traffic({ from, to, groupBy: group as TrafficGroup }),
    placeholderData: keepPreviousData,
    retry: false,
  });
  // Dữ liệu giữ lại của nhóm cũ không được dùng để xem trước/xuất nhóm mới.
  const report = query.isPlaceholderData ? undefined : query.data;

  const sheet = useMemo(
    () => (report ? { kind, group, from, to, report, generatedAt: new Date() } : undefined),
    [report, kind, group, from, to],
  );
  const preview = useMemo(() => (sheet ? buildReportSvg(sheet) : undefined), [sheet]);

  const run = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (format === "xlsx" || format === "pdf") {
        const blob =
          kind === "revenue"
            ? await reportsApi.exportRevenue({ from, to, groupBy: group as RevenueGroup, format })
            : await reportsApi.exportTraffic({ from, to, groupBy: group as TrafficGroup, format });
        downloadBlob(
          blob,
          exportFileName(kind === "revenue" ? "DoanhThu" : "LuuLuong", from, to, format),
        );
        toast.success("Đã tải báo cáo");
      } else {
        if (!sheet) return;
        // Dựng lại với giờ xuất thật, không dùng giờ lúc mở xem trước.
        const fresh = { ...sheet, generatedAt: new Date() };
        const name = chartFileName(kind, group, from, to);
        if (format === "png") {
          const { svg, width, height } = buildReportSvg(fresh);
          downloadBlob(await svgToPng(svg, width, height), `${name}.png`);
          toast.success("Đã tải ảnh biểu đồ");
        } else {
          printSheet(fresh, name);
          toast.info("Chọn “Lưu thành PDF” trong hộp thoại in để lưu file");
        }
      }
      onDone();
    } catch (error) {
      // Lỗi dựng ảnh/in ở trình duyệt mang thông báo riêng; lỗi API dùng thông báo của backend.
      toast.error(
        error instanceof ApiError || !(error instanceof Error)
          ? apiErrorMessage(error)
          : error.message,
      );
    } finally {
      setBusy(false);
    }
  };

  return {
    kind,
    setKind,
    kinds,
    group,
    setGroup,
    format,
    setFormat,
    title: reportTitle(kind, group),
    preview,
    report,
    loading: !report && !query.error,
    error: query.error ? apiErrorMessage(query.error) : "",
    retry: () => void query.refetch(),
    busy,
    canRun: !busy && (isChartFormat(format) ? !!sheet : true),
    run,
  };
}
