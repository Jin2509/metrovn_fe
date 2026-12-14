import { describe, expect, it } from "vitest";

import {
  dayRange,
  invalidRange,
  PAGE_SIZE,
  toTransactionQuery,
} from "@/pages/transactions/transactions.service";
import type { TransactionFilters } from "@/pages/transactions/transactions.types";

const filters = (over: Partial<TransactionFilters> = {}): TransactionFilters => ({
  q: "",
  status: "ALL",
  purpose: "ALL",
  from: "",
  to: "",
  ...over,
});

describe("toTransactionQuery", () => {
  it("bỏ các bộ lọc 'ALL' và ô trống, giữ phân trang", () => {
    expect(toTransactionQuery(filters(), 2)).toEqual({
      page: 2,
      size: PAGE_SIZE,
      from: undefined,
      to: undefined,
      status: undefined,
      purpose: undefined,
      providerRef: undefined,
    });
  });

  it("gửi đúng trạng thái, mục đích, khoảng ngày và mã giao dịch đã cắt khoảng trắng", () => {
    const q = toTransactionQuery(
      filters({
        q: "  FT123 ",
        status: "SUCCEEDED",
        purpose: "TICKET",
        from: "2026-11-01",
        to: "2026-11-30",
      }),
      0,
    );
    expect(q).toMatchObject({
      status: "SUCCEEDED",
      purpose: "TICKET",
      from: "2026-11-01",
      to: "2026-11-30",
      providerRef: "FT123",
    });
  });
});

describe("invalidRange", () => {
  it("chỉ báo lỗi khi đủ hai ngày và ngày bắt đầu sau ngày kết thúc", () => {
    expect(invalidRange({ from: "2026-11-02", to: "2026-11-01" })).toBe(true);
    expect(invalidRange({ from: "2026-11-01", to: "2026-11-01" })).toBe(false);
    expect(invalidRange({ from: "2026-11-01", to: "" })).toBe(false);
    expect(invalidRange({ from: "", to: "" })).toBe(false);
  });
});

describe("dayRange (đối soát)", () => {
  it("lấy trọn từ đầu ngày bắt đầu tới hết ngày kết thúc theo giờ máy", () => {
    const r = dayRange("2026-11-01", "2026-11-03");
    expect(r.from).toBe(new Date("2026-11-01T00:00:00").toISOString());
    expect(r.to).toBe(new Date("2026-11-03T23:59:59.999").toISOString());
    expect(new Date(r.to).getTime() - new Date(r.from).getTime()).toBe(3 * 86_400_000 - 1);
  });
});
