import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Chữ cái đầu của họ và tên, dùng cho avatar (vd. "Nguyễn Văn An" → "NA"). */
export function initials(name: string) {
  const words = name.trim().split(/\s+/);
  return (
    (words[0]?.[0] ?? "") + (words.length > 1 ? words[words.length - 1][0] : "")
  ).toUpperCase();
}

/** Số tiền VND có phân cách hàng nghìn (vd. 38000 → "38.000 VND"). */
export const money = (n: number) => new Intl.NumberFormat("vi-VN").format(n) + " VND";
