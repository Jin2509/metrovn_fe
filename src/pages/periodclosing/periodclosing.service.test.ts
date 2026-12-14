import { beforeEach, describe, expect, it } from "vitest";

import type { Report } from "@/lib/api";
import {
  closeAccountingPeriod,
  PERIOD_MONTHS,
  periodRange,
  toPeriods,
} from "@/pages/periodclosing/periodclosing.service";
import { auditStore, closedMonthsStore, periodsStore } from "@/stores/admin";

const NOW = new Date(2026, 10, 25); // 25/11/2026

const report = (rows: Report["rows"]): Report => ({
  title: "Doanh thu theo tháng",
  from: "2026-06-01",
  to: "2026-11-25",
  totalCount: rows.reduce((s, r) => s + r.count, 0),
  totalAmountVnd: rows.reduce((s, r) => s + (r.amountVnd ?? 0), 0),
  rows,
});

beforeEach(() => {
  closedMonthsStore.set(() => []);
  periodsStore.set(() => []);
  auditStore.set(() => []);
});

describe("periodRange", () => {
  it("từ ngày 1 của tháng xa nhất tới hôm nay", () => {
    expect(periodRange(NOW)).toEqual({ from: "2026-06-01", to: "2026-11-25" });
  });
});

describe("toPeriods", () => {
  it("đủ 6 kỳ mới nhất trước, tháng không có giao dịch là 0, đánh dấu kỳ đã chốt", () => {
    const rows = toPeriods(
      report([
        { label: "2026-11", count: 3, amountVnd: 90_000 },
        { label: "2026-09", count: 1, amountVnd: 7_000 },
      ]),
      ["09/2026"],
      NOW,
    );
    expect(rows).toHaveLength(PERIOD_MONTHS);
    expect(rows.map((r) => r.month)).toEqual([
      "11/2026",
      "10/2026",
      "09/2026",
      "08/2026",
      "07/2026",
      "06/2026",
    ]);
    expect(rows[0]).toEqual({ month: "11/2026", revenue: 90_000, transactions: 3, closed: false });
    expect(rows[1]).toMatchObject({ revenue: 0, transactions: 0, closed: false });
    expect(rows[2]).toMatchObject({ revenue: 7_000, closed: true });
  });
});

describe("closeAccountingPeriod", () => {
  it("chốt một lần, cập nhật bảng kỳ và ghi nhật ký", () => {
    periodsStore.set(() => [
      { month: "10/2026", revenue: 1, transactions: 1, closed: false },
      { month: "11/2026", revenue: 2, transactions: 2, closed: false },
    ]);

    closeAccountingPeriod("10/2026");
    closeAccountingPeriod("10/2026");

    expect(closedMonthsStore.get()).toEqual(["10/2026"]);
    expect(periodsStore.get().map((p) => p.closed)).toEqual([true, false]);
    expect(auditStore.get()).toHaveLength(1);
    expect(auditStore.get()[0]).toMatchObject({ action: "Chốt kỳ", target: "10/2026" });
  });

  it("không làm gì khi chưa chọn kỳ", () => {
    closeAccountingPeriod(null);
    expect(closedMonthsStore.get()).toEqual([]);
    expect(auditStore.get()).toEqual([]);
  });
});
