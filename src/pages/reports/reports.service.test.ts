import { describe, expect, it } from "vitest";

import {
  exportFileName,
  invalidRange,
  shortDay,
  shortMoney,
  withShare,
} from "@/pages/reports/reports.service";

describe("shortMoney", () => {
  it("rút gọn theo tỷ / triệu, dưới 1 triệu giữ số đầy đủ", () => {
    expect(shortMoney(1_500_000_000)).toBe("1,5 tỷ VND");
    expect(shortMoney(2_500_000)).toBe("2,5 triệu VND");
    expect(shortMoney(950_000)).toBe("950.000 VND");
    expect(shortMoney(0)).toBe("0 VND");
  });
});

describe("shortDay", () => {
  it("yyyy-MM-dd → dd/MM, nhãn khác giữ nguyên", () => {
    expect(shortDay("2026-11-05")).toBe("05/11");
    expect(shortDay("Bến Thành")).toBe("Bến Thành");
  });
});

describe("withShare", () => {
  it("tỉ trọng theo số tiền khi có, theo số lượt với báo cáo lưu lượng", () => {
    const revenue = withShare([
      { label: "A", count: 1, amountVnd: 30 },
      { label: "B", count: 9, amountVnd: 70 },
    ]);
    expect(revenue.map((r) => r.share)).toEqual([0.3, 0.7]);

    const traffic = withShare([
      { label: "A", count: 1, amountVnd: null },
      { label: "B", count: 3, amountVnd: null },
    ]);
    expect(traffic.map((r) => r.share)).toEqual([0.25, 0.75]);
  });

  it("tổng bằng 0 thì tỉ trọng 0, không chia cho 0", () => {
    expect(withShare([{ label: "A", count: 0, amountVnd: 0 }])[0].share).toBe(0);
  });
});

describe("invalidRange / exportFileName", () => {
  it("thiếu ngày hoặc đảo ngược là không hợp lệ", () => {
    expect(invalidRange("", "2026-11-01")).toBe(true);
    expect(invalidRange("2026-11-02", "2026-11-01")).toBe(true);
    expect(invalidRange("2026-11-01", "2026-11-01")).toBe(false);
  });

  it("tên file theo loại báo cáo, khoảng ngày và định dạng", () => {
    expect(exportFileName("LuuLuong", "2026-11-01", "2026-11-30", "xlsx")).toBe(
      "HopOn_LuuLuong_2026-11-01_2026-11-30.xlsx",
    );
  });
});
