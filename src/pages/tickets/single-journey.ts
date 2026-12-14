import type { ProductStatus } from "@/lib/api";

/** Giới hạn đơn giá/km của backend (FARE_PER_KM_MIN..MAX). */
export const PER_KM_MAX = 1_000_000;

export type SingleJourneyDraft = {
  code: string;
  name: string;
  farePerKm: string;
  description: string;
  status: ProductStatus;
};

export type SingleJourneyErrors = Partial<Record<"code" | "name" | "farePerKm", string>>;

/** Kiểm tra như backend: mã 2–30 ký tự chữ/số/_ (không phân biệt hoa thường), đơn giá 1..1.000.000. */
export function validateSingleJourney(
  d: SingleJourneyDraft,
  existingCodes: string[],
): SingleJourneyErrors {
  const errors: SingleJourneyErrors = {};
  const code = d.code.trim().toUpperCase();
  if (!/^[A-Z0-9_]{2,30}$/.test(code)) errors.code = "Mã gồm 2–30 ký tự chữ, số hoặc _";
  else if (existingCodes.some((c) => c.toUpperCase() === code))
    errors.code = "Mã loại vé đã tồn tại";
  if (!d.name.trim()) errors.name = "Nhập tên loại vé";
  else if (d.name.trim().length > 100) errors.name = "Tên tối đa 100 ký tự";
  const perKm = Number(d.farePerKm);
  if (!d.farePerKm.trim() || !Number.isInteger(perKm) || perKm < 1 || perKm > PER_KM_MAX)
    errors.farePerKm = "Đơn giá là số nguyên từ 1 đến 1.000.000";
  return errors;
}
