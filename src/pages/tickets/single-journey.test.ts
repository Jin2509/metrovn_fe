import { describe, expect, it } from "vitest";
import { validateSingleJourney, type SingleJourneyDraft } from "@/pages/tickets/single-journey";

const draft = (patch: Partial<SingleJourneyDraft> = {}): SingleJourneyDraft => ({
  code: "LUOT_KM",
  name: "Vé lượt theo km",
  farePerKm: "1200",
  description: "",
  status: "ACTIVE",
  ...patch,
});

describe("tạo vé lượt", () => {
  it("dữ liệu hợp lệ thì không có lỗi", () => {
    expect(validateSingleJourney(draft(), ["DAY", "WEEK"])).toEqual({});
  });

  it("mã sai định dạng hoặc trùng (không phân biệt hoa thường)", () => {
    expect(validateSingleJourney(draft({ code: "A" }), []).code).toBeDefined();
    expect(validateSingleJourney(draft({ code: "vé-lượt" }), []).code).toBeDefined();
    expect(validateSingleJourney(draft({ code: "luot_km" }), ["LUOT_KM"]).code).toBe(
      "Mã loại vé đã tồn tại",
    );
  });

  it("bắt buộc tên và đơn giá/km nguyên trong 1..1.000.000", () => {
    expect(validateSingleJourney(draft({ name: "  " }), []).name).toBeDefined();
    for (const farePerKm of ["", "0", "1.5", "1000001", "abc"])
      expect(validateSingleJourney(draft({ farePerKm }), []).farePerKm).toBeDefined();
    expect(validateSingleJourney(draft({ farePerKm: "1000000" }), []).farePerKm).toBeUndefined();
  });
});
