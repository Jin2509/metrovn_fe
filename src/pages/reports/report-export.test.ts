import { describe, expect, it } from "vitest";
import type { Report, ReportRow } from "@/lib/api";
import {
  axisLabel,
  buildDataTableHtml,
  buildReportSvg,
  fillTimeline,
  rankRows,
  sheetStats,
  type ReportSheet,
} from "@/pages/reports/report-export";

const row = (label: string, count: number, amountVnd: number | null = null): ReportRow => ({
  label,
  count,
  amountVnd,
});
const report = (rows: ReportRow[], money: boolean): Report => ({
  title: "",
  from: "2026-11-01",
  to: "2026-11-05",
  totalCount: rows.reduce((s, r) => s + r.count, 0),
  totalAmountVnd: money ? rows.reduce((s, r) => s + (r.amountVnd ?? 0), 0) : null,
  rows,
});
const sheet = (patch: Partial<ReportSheet>): ReportSheet => ({
  kind: "revenue",
  group: "DAY",
  from: "2026-11-01",
  to: "2026-11-05",
  report: report([row("2026-11-02", 3, 60_000), row("2026-11-04", 1, 20_000)], true),
  generatedAt: new Date("2026-12-14T08:00:00Z"),
  ...patch,
});

describe("xuất báo cáo dạng biểu đồ", () => {
  it("điền 0 cho ngày, giờ, tháng không phát sinh để trục thời gian liên tục", () => {
    const days = fillTimeline("DAY", [row("2026-11-02", 3, 60_000)], "2026-11-01", "2026-11-03");
    expect(days.map((r) => [r.label, r.count, r.amountVnd])).toEqual([
      ["2026-11-01", 0, 0],
      ["2026-11-02", 3, 60_000],
      ["2026-11-03", 0, 0],
    ]);
    expect(fillTimeline("HOUR", [row("07", 9)], "", "")).toHaveLength(24);
    expect(fillTimeline("MONTH", [], "2026-11-20", "2027-01-02").map((r) => r.label)).toEqual([
      "2026-11",
      "2026-12",
      "2027-01",
    ]);
    // Nhóm danh mục giữ nguyên.
    expect(fillTimeline("STATION", [row("Ga A", 1)], "2026-11-01", "2026-11-03")).toHaveLength(1);
  });

  it("xếp hạng giảm dần và gộp phần đuôi thành Khác khi quá 12 mục", () => {
    const rows = Array.from({ length: 15 }, (_, i) => row(`Ga ${i}`, i + 1));
    const ranked = rankRows(rows, false);
    expect(ranked).toHaveLength(12);
    expect(ranked[0].label).toBe("Ga 14");
    expect(ranked[11]).toEqual({ label: "Khác (4 mục)", count: 1 + 2 + 3 + 4, amountVnd: null });
  });

  it("nhãn trục theo nhóm", () => {
    expect(axisLabel("DAY", "2026-11-02")).toBe("02/11");
    expect(axisLabel("MONTH", "2026-11")).toBe("11/2026");
    expect(axisLabel("HOUR", "07")).toBe("7h");
    expect(axisLabel("STATION", "Bến Thành")).toBe("Bến Thành");
  });

  it("chỉ số chính: tổng, số giao dịch, cao nhất, trung bình", () => {
    const s = sheet({});
    const stats = sheetStats(s, fillTimeline("DAY", s.report.rows, s.from, s.to));
    expect(stats.map((x) => x.label)).toEqual([
      "Tổng doanh thu",
      "Số giao dịch",
      "Cao nhất",
      "Trung bình mỗi ngày",
    ]);
    expect(stats[2].value).toContain("02/11");
  });

  it("SVG có tiêu đề, kỳ báo cáo và thoát ký tự đặc biệt trong nhãn", () => {
    const { svg, width, height } = buildReportSvg(
      sheet({
        kind: "traffic",
        group: "STATION",
        report: report([row("Ga <A> & B", 5), row("Ga C", 2)], false),
      }),
    );
    expect(width).toBe(1200);
    expect(height).toBeGreaterThan(300);
    expect(svg).toContain("Lưu lượng hành khách theo ga");
    expect(svg).toContain("01/11/2026 – 05/11/2026");
    expect(svg).toContain("Ga &lt;A&gt; &amp; B");
    expect(svg).not.toContain("<A>");
    expect(svg).toContain("71%");
  });

  it("kỳ không có dữ liệu thì báo trống thay vì vẽ trục rỗng", () => {
    const { svg } = buildReportSvg(sheet({ report: report([], true) }));
    expect(svg).toContain("Không có dữ liệu trong khoảng thời gian này");
  });

  it("bảng số liệu của bản in có đủ mọi dòng", () => {
    const html = buildDataTableHtml(sheet({}));
    expect(html.match(/<tr>/g)).toHaveLength(1 + 5);
    expect(html).toContain("Doanh thu (VND)");
  });
});
