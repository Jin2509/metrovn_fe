import { describe, expect, it } from "vitest";

import type { StudentVerificationResponse } from "@/lib/api";
import {
  isOverdue,
  reasonsOf,
  REVIEW_SLA_HOURS,
  studentStats,
  toVerification,
} from "@/pages/studentverification/student.service";

const response = (over: Partial<StudentVerificationResponse> = {}) =>
  ({
    id: "1",
    userId: "u1",
    userFullName: "Minh Anh",
    userEmail: "anh@metro.vn",
    status: "NEEDS_REVIEW",
    declaredFullName: "Nguyễn Minh Anh",
    declaredStudentCode: "SV001",
    declaredSchool: "ĐH Bách khoa",
    aiIsStudentCard: true,
    aiFullName: "NGUYEN MINH ANH",
    aiStudentCode: "SV001",
    aiSchool: "ĐH Bách khoa",
    aiValidUntil: "2027-06-30",
    aiConfidence: 0.92,
    aiTamperingSuspected: false,
    aiNotes: null,
    aiError: null,
    aiAttempts: 1,
    decisionSource: null,
    decisionReasons: null,
    reviewedBy: null,
    reviewNote: null,
    approvedUntil: null,
    submittedAt: "2026-11-24T08:00:00Z",
    decidedAt: null,
    imageAvailable: true,
    ...over,
  }) as StudentVerificationResponse;

describe("toVerification", () => {
  it("tách thông tin khai báo và kết quả AI", () => {
    const v = toVerification(response());
    expect(v.accountName).toBe("Minh Anh");
    expect(v.declared).toEqual({
      fullName: "Nguyễn Minh Anh",
      studentCode: "SV001",
      school: "ĐH Bách khoa",
    });
    expect(v.ai).toMatchObject({ isStudentCard: true, confidence: 0.92, attempts: 1 });
  });
});

describe("isOverdue", () => {
  const submittedAt = "2026-11-24T08:00:00Z";
  const after = (hours: number) => new Date(Date.parse(submittedAt) + hours * 3_600_000);

  it(`hồ sơ cần xem xét quá ${REVIEW_SLA_HOURS} giờ là trễ hạn`, () => {
    expect(isOverdue({ status: "NEEDS_REVIEW", submittedAt }, after(REVIEW_SLA_HOURS + 1))).toBe(
      true,
    );
    expect(isOverdue({ status: "NEEDS_REVIEW", submittedAt }, after(REVIEW_SLA_HOURS - 1))).toBe(
      false,
    );
  });

  it("hồ sơ đã có kết quả không bao giờ trễ hạn", () => {
    expect(isOverdue({ status: "APPROVED", submittedAt }, after(100))).toBe(false);
  });
});

describe("studentStats", () => {
  it("tỉ lệ tự động tính trên hồ sơ đã có quyết định", () => {
    const items = [
      toVerification(response({ id: "1", status: "APPROVED", decisionSource: "AI" })),
      toVerification(response({ id: "2", status: "APPROVED", decisionSource: "MANUAL" })),
      toVerification(response({ id: "3", status: "NEEDS_REVIEW" })),
    ];
    expect(studentStats(items)).toEqual({
      total: 3,
      auto: 1,
      autoRate: 0.5,
      needsReview: 1,
      verified: 2,
    });
    expect(studentStats([]).autoRate).toBe(0);
  });
});

describe("reasonsOf", () => {
  it("tách lý do theo dòng hoặc dấu chấm phẩy, bỏ dòng trống", () => {
    expect(reasonsOf({ decisionReasons: "Ảnh mờ; Sai trường\n\nHết hạn thẻ" })).toEqual([
      "Ảnh mờ",
      "Sai trường",
      "Hết hạn thẻ",
    ]);
    expect(reasonsOf({ decisionReasons: null })).toEqual([]);
  });
});
