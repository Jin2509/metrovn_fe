import type { BusStop as ApiBusStop, Facility, FacilityCategory } from "@/lib/api";

// "Quanh ga" dùng đúng quy ước của app mobile (`network_remote_source.dart`, `network_dtos.dart`,
// `place_groups.dart`), để Admin thấy cùng dữ liệu và cùng cách chia nhóm với hành khách.

/** Lớp xe buýt trên bản đồ: bán kính và số trạm tối đa mỗi ga, như `mapBusRadiusKm` và `limit: 5` của mobile. */
export const MAP_BUS_RADIUS_KM = 0.5;
export const MAP_BUS_LIMIT = 5;
/** Đi bộ 75 m/phút, tối thiểu 1 phút, làm tròn lên (mobile: `(m / 75).ceil().clamp(1, 999)`). */
export const WALK_M_PER_MIN = 75;

export const walkMinutes = (meters: number | null | undefined) =>
  Math.min(999, Math.max(1, Math.ceil((meters ?? 0) / WALK_M_PER_MIN)));

/** Nhóm lọc ở mục Quanh ga (mobile `PlaceGroup`). Trạm xe buýt là một nhóm riêng. */
export type PlaceGroup =
  "bus" | "health" | "market" | "food" | "education" | "leisure" | "services";

export const PLACE_GROUPS: PlaceGroup[] = [
  "bus",
  "health",
  "market",
  "food",
  "education",
  "leisure",
  "services",
];

export const PLACE_GROUP_LABELS: Record<PlaceGroup, string> = {
  bus: "Xe buýt",
  health: "Y tế",
  market: "Chợ & mua sắm",
  food: "Ăn uống",
  education: "Trường học",
  leisure: "Vui chơi",
  services: "Tiện ích",
};

/** Màu ghim trên bản đồ (Leaflet không đọc token CSS nên dùng mã màu cố định). */
export const PLACE_GROUP_COLORS: Record<PlaceGroup, string> = {
  bus: "#22a35a",
  health: "#ef4444",
  market: "#8b5cf6",
  food: "#f59e0b",
  education: "#2f6fdb",
  leisure: "#16a34a",
  services: "#64748b",
};

/** Loại tiện ích (mobile `AmenityKind`). */
export type AmenityKind =
  | "hospital"
  | "market"
  | "shop"
  | "food"
  | "school"
  | "park"
  | "landmark"
  | "atm"
  | "parking"
  | "toilet";

export const AMENITY_KIND_LABELS: Record<AmenityKind, string> = {
  hospital: "Bệnh viện",
  market: "Chợ",
  shop: "Mua sắm",
  food: "Ăn uống",
  school: "Trường học",
  park: "Công viên",
  landmark: "Địa danh",
  atm: "ATM",
  parking: "Bãi gửi xe",
  toilet: "Nhà vệ sinh",
};

const kindGroup: Record<AmenityKind, PlaceGroup> = {
  hospital: "health",
  market: "market",
  shop: "market",
  food: "food",
  school: "education",
  park: "leisure",
  landmark: "leisure",
  atm: "services",
  parking: "services",
  toilet: "services",
};

/**
 * Nhóm backend → loại tiện ích, như `NetworkDtos.amenity`. `TRANSPORT` bị bỏ vì gộp cả trạm buýt lẫn bãi
 * xe nên không gán được một loại; trạm buýt đã có từ API buýt.
 */
export function amenityKind(category: FacilityCategory): AmenityKind | null {
  switch (category) {
    case "FOOD":
      return "food";
    case "HEALTH":
      return "hospital";
    case "EDUCATION":
      return "school";
    case "SHOP":
      return "shop";
    case "PARK":
      return "park";
    case "BANK":
      return "atm";
    case "TRANSPORT":
      return null;
    default:
      return "landmark";
  }
}

/** Trạm buýt quanh ga. */
export type NearbyBusStop = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  walkMinutes: number;
  routes: string[];
};

/** Một dòng ở mục Quanh ga: tiện ích hoặc trạm xe buýt. */
export type NearbyPlace = {
  /** Khoá nối dòng trong danh sách với ghim trên bản đồ. */
  key: string;
  group: PlaceGroup;
  name: string;
  /** Nhãn loại (tên loại tiện ích, hoặc "Xe buýt"). */
  kind: string;
  /** Số tuyến của trạm buýt; rỗng với tiện ích. */
  routes: string[];
  address: string | null;
  lat: number | null;
  lng: number | null;
  walkMinutes: number;
};

/**
 * Gộp các dòng (trạm × tuyến) backend trả về thành từng trạm kèm danh sách tuyến, như `NetworkDtos.busStops`
 * của mobile: gộp theo `stopId`, giữ thứ tự backend đã sắp (gần nhất trước).
 */
export function toBusStops(rows: ApiBusStop[]): NearbyBusStop[] {
  const byStop = new Map<string, NearbyBusStop>();
  for (const row of rows) {
    const id = row.stopId || row.name;
    if (!id) continue;
    const stop = byStop.get(id) ?? {
      id,
      name: row.name || id,
      lat: row.latitude,
      lng: row.longitude,
      walkMinutes: walkMinutes(row.distanceMeters),
      routes: [],
    };
    // `routes` là danh sách đã tách; `routeCode` ("8,19") chỉ dùng khi backend cũ không trả `routes`.
    const codes = row.routes?.length ? row.routes : (row.routeCode ?? "").split(",");
    for (const code of codes.map((c) => c.trim()))
      if (code && !stop.routes.includes(code)) stop.routes.push(code);
    byStop.set(id, stop);
  }
  return [...byStop.values()];
}

export function toAmenityPlace(f: Facility): NearbyPlace | null {
  const kind = amenityKind(f.category);
  const name = f.name?.trim();
  if (!kind || !name) return null;
  return {
    key: `amenity:${name}:${Math.round(f.distanceMeters ?? 0)}`,
    group: kindGroup[kind],
    name,
    kind: AMENITY_KIND_LABELS[kind],
    routes: [],
    address: f.address,
    lat: f.latitude,
    lng: f.longitude,
    walkMinutes: walkMinutes(f.distanceMeters),
  };
}

/** Gộp tiện ích và trạm buýt của một ga, gần nhất trước (mobile `NearbyPlace.of`). */
export function nearbyPlaces(bus: ApiBusStop[], facilities: Facility[]): NearbyPlace[] {
  const buses: NearbyPlace[] = toBusStops(bus).map((b) => ({
    key: `bus:${b.id}`,
    group: "bus",
    name: b.name,
    kind: PLACE_GROUP_LABELS.bus,
    routes: b.routes,
    address: null,
    lat: b.lat,
    lng: b.lng,
    walkMinutes: b.walkMinutes,
  }));
  const amenities = facilities.map(toAmenityPlace).filter((p): p is NearbyPlace => !!p);
  return [...buses, ...amenities].sort((a, b) => a.walkMinutes - b.walkMinutes);
}

export const walkLabel = (minutes: number) => `${minutes} phút đi bộ`;
