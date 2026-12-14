import type { Report, ReportRow, RevenueGroup, TrafficGroup } from "@/lib/api";
import { shortMoney } from "@/pages/reports/reports.service";

// Xuất báo cáo dạng biểu đồ, dựng hoàn toàn ở trình duyệt: PDF của backend chỉ có bảng.
// Một bảng SVG (tiêu đề, chỉ số chính, biểu đồ) dùng chung cho ảnh PNG và bản in/PDF.

export type ReportKind = "revenue" | "traffic";
export type ReportGroup = RevenueGroup | TrafficGroup;

export const KIND_LABEL: Record<ReportKind, string> = {
  revenue: "Doanh thu",
  traffic: "Lưu lượng hành khách",
};

export const GROUP_OPTIONS: Record<ReportKind, [ReportGroup, string][]> = {
  revenue: [
    ["DAY", "Ngày"],
    ["MONTH", "Tháng"],
    ["SERVICE", "Dịch vụ"],
    ["PRODUCT", "Loại vé"],
  ],
  traffic: [
    ["STATION", "Ga"],
    ["LINE", "Tuyến"],
    ["HOUR", "Giờ"],
  ],
};

const GROUP_NOUN: Record<ReportGroup, string> = {
  DAY: "ngày",
  MONTH: "tháng",
  SERVICE: "dịch vụ",
  PRODUCT: "loại vé",
  STATION: "ga",
  LINE: "tuyến",
  HOUR: "giờ trong ngày",
};

/** Nhóm theo thời gian vẽ cột theo trục thời gian; nhóm theo danh mục vẽ thanh ngang xếp hạng. */
export const isTimeGroup = (group: ReportGroup) =>
  group === "DAY" || group === "MONTH" || group === "HOUR";

export const reportTitle = (kind: ReportKind, group: ReportGroup) =>
  `${KIND_LABEL[kind]} theo ${GROUP_NOUN[group]}`;

/** yyyy-MM-dd → dd/MM/yyyy */
export const viDate = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return d ? `${d}/${m}/${y}` : iso;
};

/** Nhãn trục: ngày dd/MM, tháng MM/yyyy, giờ "7h". */
export function axisLabel(group: ReportGroup, label: string) {
  if (group === "DAY" && /^\d{4}-\d{2}-\d{2}$/.test(label))
    return `${label.slice(8, 10)}/${label.slice(5, 7)}`;
  if (group === "MONTH" && /^\d{4}-\d{2}$/.test(label))
    return `${label.slice(5, 7)}/${label.slice(0, 4)}`;
  if (group === "HOUR" && /^\d{1,2}$/.test(label)) return `${Number(label)}h`;
  return label;
}

const pad = (n: number) => String(n).padStart(2, "0");
const MAX_FILLED_DAYS = 120;

/**
 * Backend chỉ trả các mốc có phát sinh. Trên trục thời gian, mốc vắng nghĩa là 0 (không có giao
 * dịch/lượt qua cổng), nên điền đủ để khoảng trống hiện đúng. Kỳ quá dài thì giữ nguyên.
 */
export function fillTimeline(group: ReportGroup, rows: ReportRow[], from: string, to: string) {
  if (!isTimeGroup(group)) return rows;
  const money = rows.some((r) => r.amountVnd !== null);
  const byLabel = new Map(rows.map((r) => [r.label, r]));
  const zero = (label: string): ReportRow => ({ label, count: 0, amountVnd: money ? 0 : null });
  const labels: string[] = [];
  if (group === "HOUR") for (let h = 0; h < 24; h++) labels.push(pad(h));
  else {
    const start = new Date(`${from}T00:00:00Z`);
    const end = new Date(`${to}T00:00:00Z`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return rows;
    if (group === "DAY") {
      if ((end.getTime() - start.getTime()) / 86_400_000 + 1 > MAX_FILLED_DAYS) return rows;
      for (let d = start; d <= end; d = new Date(d.getTime() + 86_400_000))
        labels.push(d.toISOString().slice(0, 10));
    } else {
      let y = start.getUTCFullYear();
      let m = start.getUTCMonth();
      while (y < end.getUTCFullYear() || (y === end.getUTCFullYear() && m <= end.getUTCMonth())) {
        labels.push(`${y}-${pad(m + 1)}`);
        if (++m === 12) [y, m] = [y + 1, 0];
      }
    }
  }
  // Nhãn lạ (không thuộc khoảng) vẫn giữ để không mất số liệu.
  const extra = rows.filter((r) => !labels.includes(r.label));
  return [...labels.map((l) => byLabel.get(l) ?? zero(l)), ...extra];
}

const OTHER_LIMIT = 12;

/** Xếp hạng giảm dần; quá nhiều mục thì gộp phần đuôi thành "Khác". */
export function rankRows(rows: ReportRow[], money: boolean): ReportRow[] {
  const value = (r: ReportRow) => (money ? (r.amountVnd ?? 0) : r.count);
  const sorted = [...rows].sort((a, b) => value(b) - value(a));
  if (sorted.length <= OTHER_LIMIT) return sorted;
  const head = sorted.slice(0, OTHER_LIMIT - 1);
  const tail = sorted.slice(OTHER_LIMIT - 1);
  return [
    ...head,
    {
      label: `Khác (${tail.length} mục)`,
      count: tail.reduce((s, r) => s + r.count, 0),
      amountVnd: money ? tail.reduce((s, r) => s + (r.amountVnd ?? 0), 0) : null,
    },
  ];
}

export type ReportSheet = {
  kind: ReportKind;
  group: ReportGroup;
  from: string;
  to: string;
  report: Report;
  /** Thời điểm xuất, hiện ở chân trang. */
  generatedAt: Date;
};

// Màu cho bản xuất (luôn nền sáng để in): cột dùng sắc thương hiệu đã kiểm tra tương phản và độ
// bão hoà; chữ dùng mực chữ, không dùng màu của cột.
const C = {
  bar: "#0089a0",
  ink: "#0b1c2c",
  muted: "#576574",
  grid: "#e6ebef",
  surface: "#ffffff",
  panel: "#f4f7f9",
};
const FONT = `'Be Vietnam Pro', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif`;
const WIDTH = 1200;
const MARGIN = 56;

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
const truncate = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);
const num = (n: number) => n.toLocaleString("vi-VN");
/** Nhãn trục: tiền rút gọn theo cách đọc tiếng Việt (nghìn, tr, tỷ); số lượt ghi đủ. */
function axisValue(v: number, money: boolean) {
  if (!money) return num(v);
  const f = (x: number) => x.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
  if (v >= 1e9) return `${f(v / 1e9)} tỷ`;
  if (v >= 1e6) return `${f(v / 1e6)} tr`;
  if (v >= 1e3) return `${f(v / 1e3)} nghìn`;
  return f(v);
}

function text(
  x: number,
  y: number,
  content: string,
  opts: { size?: number; weight?: number; fill?: string; anchor?: "start" | "middle" | "end" } = {},
) {
  return `<text x="${x}" y="${y}" font-size="${opts.size ?? 14}" font-weight="${opts.weight ?? 400}" fill="${opts.fill ?? C.ink}" text-anchor="${opts.anchor ?? "start"}">${esc(content)}</text>`;
}

/** Thanh/cột: đầu dữ liệu bo 4px, chân vuông trên đường gốc. */
function columnPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h);
  if (h <= 0) return "";
  return `<path d="M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z" fill="${C.bar}"/>`;
}
function barPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, h / 2, w);
  if (w <= 0) return "";
  return `<path d="M${x},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h - r} Q${x + w},${y + h} ${x + w - r},${y + h} H${x} Z" fill="${C.bar}"/>`;
}

/** Bước "đẹp" cho lưới trục: 1, 2, 2.5, 5 × 10^n. */
function niceMax(max: number, ticks = 4) {
  if (max <= 0) return { top: ticks, step: 1 };
  const raw = max / ticks;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  return { top: step * ticks, step };
}

function columnChart(rows: ReportRow[], group: ReportGroup, money: boolean, top: number) {
  const height = 340;
  const left = MARGIN + 64;
  const right = WIDTH - MARGIN;
  const base = top + height;
  const values = rows.map((r) => (money ? (r.amountVnd ?? 0) : r.count));
  const { top: maxTick, step } = niceMax(Math.max(0, ...values));
  const y = (v: number) => base - (v / maxTick) * height;
  const parts: string[] = [];
  for (let v = 0; v <= maxTick + step / 2; v += step) {
    parts.push(
      `<line x1="${left}" x2="${right}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 0 ? C.muted : C.grid}" stroke-width="1"/>`,
      text(left - 10, y(v) + 4, axisValue(v, money), { size: 12, fill: C.muted, anchor: "end" }),
    );
  }
  const slot = (right - left) / Math.max(1, rows.length);
  const barW = Math.min(24, Math.max(2, slot - 2));
  const every = Math.ceil(rows.length / Math.floor((right - left) / 44));
  const maxIndex = values.indexOf(Math.max(...values));
  rows.forEach((r, i) => {
    const v = values[i];
    const cx = left + slot * i + slot / 2;
    parts.push(columnPath(cx - barW / 2, y(v), barW, base - y(v)));
    if (i % every === 0)
      parts.push(
        text(cx, base + 20, axisLabel(group, r.label), {
          size: 12,
          fill: C.muted,
          anchor: "middle",
        }),
      );
  });
  // Chỉ ghi số ở cột cao nhất: đủ để đọc mức, không rải số lên mọi cột.
  if (values.length && values[maxIndex] > 0) {
    const cx = left + slot * maxIndex + slot / 2;
    parts.push(
      text(
        cx,
        y(values[maxIndex]) - 8,
        money ? shortMoney(values[maxIndex]) : num(values[maxIndex]),
        {
          size: 12,
          weight: 600,
          anchor: "middle",
        },
      ),
    );
  }
  return { svg: parts.join(""), height: height + 36 };
}

function barChart(rows: ReportRow[], money: boolean, top: number) {
  const ranked = rankRows(rows, money);
  const values = ranked.map((r) => (money ? (r.amountVnd ?? 0) : r.count));
  const total = values.reduce((s, v) => s + v, 0);
  const max = Math.max(1, ...values);
  const labelW = 260;
  const valueW = 210;
  const left = MARGIN + labelW;
  const maxW = WIDTH - MARGIN - valueW - left;
  const rowH = 34;
  const barH = 20;
  const parts: string[] = [];
  ranked.forEach((r, i) => {
    const v = values[i];
    const rowTop = top + i * rowH;
    const w = (v / max) * maxW;
    parts.push(
      text(left - 14, rowTop + barH / 2 + 5, truncate(r.label, 34), { size: 14, anchor: "end" }),
      barPath(left, rowTop, Math.max(w, v > 0 ? 2 : 0), barH),
      // Giá trị ở đầu thanh, tỉ trọng nhạt màu ngay sau (cùng một dòng chữ).
      `<text x="${left + w + 10}" y="${rowTop + barH / 2 + 5}" font-size="13" font-weight="600" fill="${C.ink}">${esc(money ? shortMoney(v) : `${num(v)} lượt`)}<tspan font-weight="400" fill="${C.muted}">${total ? `  ·  ${Math.round((v / total) * 100)}%` : ""}</tspan></text>`,
    );
  });
  parts.push(
    `<line x1="${left}" x2="${left}" y1="${top - 6}" y2="${top + ranked.length * rowH - 8}" stroke="${C.muted}" stroke-width="1"/>`,
  );
  return { svg: parts.join(""), height: Math.max(rowH, ranked.length * rowH) };
}

/** Các chỉ số chính phía trên biểu đồ. */
export function sheetStats(sheet: ReportSheet, rows: ReportRow[]) {
  const money = sheet.kind === "revenue";
  const value = (r: ReportRow) => (money ? (r.amountVnd ?? 0) : r.count);
  const totalValue = money ? (sheet.report.totalAmountVnd ?? 0) : sheet.report.totalCount;
  const fmt = (v: number) => (money ? shortMoney(v) : `${num(v)} lượt`);
  const stats: { label: string; value: string }[] = [
    { label: money ? "Tổng doanh thu" : "Tổng lượt qua cổng", value: fmt(totalValue) },
  ];
  if (money) stats.push({ label: "Số giao dịch", value: num(sheet.report.totalCount) });
  const peak = rows.reduce<ReportRow | undefined>(
    (b, r) => (!b || value(r) > value(b) ? r : b),
    undefined,
  );
  if (peak && value(peak) > 0)
    stats.push({
      label: isTimeGroup(sheet.group) ? "Cao nhất" : `Dẫn đầu (${GROUP_NOUN[sheet.group]})`,
      value: `${truncate(axisLabel(sheet.group, peak.label), 22)} · ${fmt(value(peak))}`,
    });
  if (isTimeGroup(sheet.group) && rows.length)
    stats.push({
      label: `Trung bình mỗi ${sheet.group === "HOUR" ? "giờ" : GROUP_NOUN[sheet.group]}`,
      value: fmt(Math.round(totalValue / rows.length)),
    });
  return stats;
}

/** Bảng báo cáo hoàn chỉnh dạng SVG (khổ ngang, nền trắng). */
export function buildReportSvg(sheet: ReportSheet) {
  const money = sheet.kind === "revenue";
  const rows = fillTimeline(sheet.group, sheet.report.rows, sheet.from, sheet.to);
  const parts: string[] = [];
  let y = MARGIN;
  parts.push(
    text(MARGIN, y + 4, "HOPON METRO · BÁO CÁO", { size: 13, weight: 600, fill: C.muted }),
  );
  y += 40;
  parts.push(text(MARGIN, y, reportTitle(sheet.kind, sheet.group), { size: 30, weight: 700 }));
  y += 30;
  parts.push(
    text(MARGIN, y, `Kỳ báo cáo: ${viDate(sheet.from)} – ${viDate(sheet.to)}`, {
      size: 15,
      fill: C.muted,
    }),
  );
  y += 30;

  const stats = sheetStats(sheet, rows);
  const gap = 16;
  const boxW = (WIDTH - MARGIN * 2 - gap * (stats.length - 1)) / stats.length;
  stats.forEach((s, i) => {
    const x = MARGIN + i * (boxW + gap);
    parts.push(
      `<rect x="${x}" y="${y}" width="${boxW}" height="84" rx="10" fill="${C.panel}"/>`,
      text(x + 18, y + 30, s.label, { size: 13, fill: C.muted }),
      text(x + 18, y + 62, s.value, { size: 22, weight: 700 }),
    );
  });
  y += 84 + 44;

  if (!rows.length || rows.every((r) => (money ? !r.amountVnd : !r.count))) {
    parts.push(
      text(WIDTH / 2, y + 60, "Không có dữ liệu trong khoảng thời gian này", {
        size: 16,
        fill: C.muted,
        anchor: "middle",
      }),
    );
    y += 120;
  } else {
    const chart = isTimeGroup(sheet.group)
      ? columnChart(rows, sheet.group, money, y)
      : barChart(rows, money, y);
    parts.push(chart.svg);
    y += chart.height + 24;
  }

  const stamp = sheet.generatedAt.toLocaleString("vi-VN", { hour12: false });
  parts.push(
    `<line x1="${MARGIN}" x2="${WIDTH - MARGIN}" y1="${y}" y2="${y}" stroke="${C.grid}"/>`,
    text(MARGIN, y + 26, `Nguồn: hệ thống HopOn · Xuất lúc ${stamp}`, { size: 12, fill: C.muted }),
    text(WIDTH - MARGIN, y + 26, money ? "Đơn vị: VND" : "Đơn vị: lượt qua cổng soát vé", {
      size: 12,
      fill: C.muted,
      anchor: "end",
    }),
  );
  const height = y + 26 + MARGIN - 16;
  return {
    width: WIDTH,
    height,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" font-family="${esc(FONT)}" role="img" aria-label="${esc(reportTitle(sheet.kind, sheet.group))}"><rect width="100%" height="100%" fill="${C.surface}"/>${parts.join("")}</svg>`,
  };
}

export const svgDataUrl = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** Vẽ SVG lên canvas (độ phân giải ×2 cho nét khi chèn vào slide/tài liệu) rồi lấy PNG. */
export function svgToPng(svg: string, width: number, height: number, scale = 2): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Trình duyệt không hỗ trợ vẽ ảnh"));
      ctx.scale(scale, scale);
      ctx.drawImage(image, 0, 0, width, height);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Không tạo được ảnh"))));
    };
    image.onerror = () => reject(new Error("Không dựng được biểu đồ"));
    image.src = svgDataUrl(svg);
  });
}

/** Bảng số liệu đầy đủ đi kèm bản in, để PDF vẫn đọc được từng con số. */
export function buildDataTableHtml(sheet: ReportSheet) {
  const money = sheet.kind === "revenue";
  const value = (r: ReportRow) => (money ? (r.amountVnd ?? 0) : r.count);
  // Theo thời gian: giữ thứ tự thời gian; theo danh mục: đủ mọi mục (không gộp "Khác"), giảm dần.
  const rows = isTimeGroup(sheet.group)
    ? fillTimeline(sheet.group, sheet.report.rows, sheet.from, sheet.to)
    : [...sheet.report.rows].sort((a, b) => value(b) - value(a));
  const head = GROUP_OPTIONS[sheet.kind].find(([g]) => g === sheet.group)?.[1] ?? "";
  const body = rows
    .map(
      (r) =>
        `<tr><td>${esc(axisLabel(sheet.group, r.label))}</td>${money ? `<td class="n">${num(r.amountVnd ?? 0)}</td>` : ""}<td class="n">${num(r.count)}</td></tr>`,
    )
    .join("");
  return `<table><thead><tr><th>${esc(head)}</th>${money ? `<th class="n">Doanh thu (VND)</th><th class="n">Số giao dịch</th>` : `<th class="n">Lượt</th>`}</tr></thead><tbody>${body}</tbody></table>`;
}

/**
 * Bản in khổ A4 ngang: biểu đồ + bảng số liệu. Mở hộp thoại in của trình duyệt, người dùng chọn
 * "Lưu thành PDF". Dùng iframe ẩn để không rời trang.
 */
export function printSheet(sheet: ReportSheet, documentTitle: string) {
  const { svg } = buildReportSvg(sheet);
  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${esc(documentTitle)}</title><style>
@page { size: A4 landscape; margin: 12mm; }
body { margin: 0; font-family: ${FONT}; color: ${C.ink}; }
svg { width: 100%; height: auto; display: block; }
h2 { font-size: 14px; margin: 18px 0 8px; break-after: avoid; }
table { width: 100%; border-collapse: collapse; font-size: 11px; }
th, td { padding: 5px 8px; border-bottom: 1px solid ${C.grid}; text-align: left; }
th { color: ${C.muted}; font-weight: 600; }
.n { text-align: right; font-variant-numeric: tabular-nums; }
tr { break-inside: avoid; }
</style></head><body>${svg}<h2>Số liệu chi tiết</h2>${buildDataTableHtml(sheet)}</body></html>`;
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.append(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    throw new Error("Trình duyệt chặn in báo cáo");
  }
  doc.open();
  doc.write(html);
  doc.close();
  const cleanup = () => setTimeout(() => frame.remove(), 500);
  win.addEventListener("afterprint", cleanup, { once: true });
  // Chờ trình duyệt dàn trang xong rồi mới in.
  setTimeout(() => {
    win.focus();
    win.print();
  }, 50);
}

export const chartFileName = (kind: ReportKind, group: ReportGroup, from: string, to: string) =>
  `HopOn_${kind === "revenue" ? "DoanhThu" : "LuuLuong"}_${group}_${from}_${to}`;
