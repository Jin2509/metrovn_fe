import "leaflet/dist/leaflet.css";
import { Bus } from "lucide-react";
import {
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { useEffect } from "react";
import {
  PLACE_GROUP_COLORS,
  PLACE_GROUP_LABELS,
  walkLabel,
  type NearbyPlace,
  type PlaceGroup,
} from "@/lib/nearby";
import {
  busStops,
  lineStations,
  lineStationsStore,
  lines,
  stations,
  stationsStore,
  stopsForStation,
  type MetroLine,
  type Station,
} from "@/stores/metro";

/**
 * Dữ liệu tuyến/ga thay cho dữ liệu giả (vd. lấy từ API). Bỏ trống thì bản đồ dùng dữ liệu giả.
 * `paths[lineId]` là các ga của tuyến theo đúng thứ tự để vẽ đường tuyến.
 */
export type MapNetwork = {
  lines: MetroLine[];
  stations: Station[];
  paths: Record<string, Station[]>;
};

/** Màu tô ga (nền) và viền cảnh báo — dùng mã màu cố định vì Leaflet vẽ ngoài hệ token CSS. */
export type StationMarkerState = { fill: string; label?: string };

type Props = {
  /** Tô màu từng ga theo trạng thái ga / thông báo đang hiệu lực; ga không có trong map giữ màu trắng. */
  stationStates?: Record<string, StationMarkerState> | undefined;
  /** Bấm lên bản đồ để chọn tọa độ (form thêm/sửa ga). */
  onPickLocation?: ((lat: number, lng: number) => void) | undefined;
  /** Điểm đang chọn trong form — vẽ ghim để người dùng thấy vị trí. */
  pickedPoint?: { lat: number; lng: number } | null | undefined;
  /** Vị trí tàu (mô phỏng theo lịch) — vẽ chấm nhỏ màu đậm, chú thích hướng chạy. */
  trains?: { id: string; lat: number; lng: number; label: string }[] | undefined;
  showBus?: boolean | undefined;
  /** "Quanh ga" của ga đang chọn: ghim theo màu nhóm, giống mục Quanh ga của mobile. */
  places?: NearbyPlace[] | undefined;
  /** Chỉ vẽ ghim của nhóm này; `null` vẽ tất cả. */
  placeGroup?: PlaceGroup | null | undefined;
  /** Ghim đang chọn trong danh sách, vẽ to và có viền. */
  placeKey?: string | null | undefined;
  visibleLines?: string[] | undefined;
  focusStationId?: string | null | undefined;
  highlightRoute?: string | null | undefined;
  onSelectStation?: ((id: string) => void) | undefined;
  height?: number | string | undefined;
  network?: MapNetwork | undefined;
};

function PickLocation({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click: (e) =>
      onPick(Math.round(e.latlng.lat * 1e7) / 1e7, Math.round(e.latlng.lng * 1e7) / 1e7),
  });
  return null;
}

/** Leaflet không tự biết khung đổi kích thước (ví dụ khi thu gọn sidebar) nên phải báo lại. */
function FitContainer() {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

function Focus({ id, all }: { id?: string | null | undefined; all: Station[] }) {
  const map = useMap();
  const s = all.find((x) => x.id === id);
  const lat = s?.lat;
  const lng = s?.lng;
  useEffect(() => {
    if (lat !== undefined && lng !== undefined) map.flyTo([lat, lng], 16, { duration: 0.8 });
  }, [lat, lng, map]);
  return null;
}

export default function MetroMap({
  network,
  showBus = true,
  visibleLines,
  focusStationId,
  highlightRoute,
  onSelectStation,
  height = 520,
  stationStates,
  trains = [],
  places = [],
  placeGroup = null,
  placeKey = null,
  onPickLocation,
  pickedPoint,
}: Props) {
  // Vẽ lại khi Admin thêm/sửa ga hoặc đổi thứ tự ga trên tuyến.
  stationsStore.use();
  lineStationsStore.use();
  const net = network ?? {
    lines,
    stations,
    paths: Object.fromEntries(lines.map((l) => [l.id, lineStations(l.id)])),
  };
  const shownLines = visibleLines ?? net.lines.map((l) => l.id);
  // Trạm buýt chỉ có trong dữ liệu giả.
  const withBus = showBus && !network;
  const busColor = "oklch(0.65 0.17 140)";
  return (
    <MapContainer
      center={[10.815, 106.73]}
      zoom={12}
      // Giữ z-index rất cao của Leaflet trong khung bản đồ để không che hộp thoại, ngăn kéo, nhãn gợi ý.
      className="isolate"
      style={{ height, width: "100%" }}
      scrollWheelZoom
    >
      <TileLayer
        attribution="&copy; OpenStreetMap"
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitContainer />
      <Focus id={focusStationId} all={net.stations} />
      {onPickLocation && <PickLocation onPick={onPickLocation} />}
      {pickedPoint && (
        <CircleMarker
          center={[pickedPoint.lat, pickedPoint.lng]}
          radius={9}
          pathOptions={{ color: "#0f172a", weight: 3, fillColor: "#f59e0b", fillOpacity: 1 }}
        >
          <Tooltip permanent direction="top" offset={[0, -8]}>
            Vị trí ga
          </Tooltip>
        </CircleMarker>
      )}
      {net.lines
        .filter((l) => shownLines.includes(l.id))
        .map((l) => (
          <Polyline
            key={l.id}
            positions={(net.paths[l.id] ?? []).map((s) => [s.lat, s.lng] as [number, number])}
            pathOptions={{
              color: l.colorHex,
              weight: 6,
              opacity: 0.85,
              dashArray: l.status === "PLANNED" ? "10 8" : undefined,
            }}
          />
        ))}
      {withBus &&
        busStops
          .filter((b) => !highlightRoute || b.routes.includes(highlightRoute))
          .map((b) => {
            const s = stations.find((x) => x.id === b.stationId)!;
            return (
              <Polyline
                key={`w${b.id}`}
                positions={[
                  [b.lat, b.lng],
                  [s.lat, s.lng],
                ]}
                pathOptions={{ color: busColor, weight: 2, dashArray: "3 5" }}
              />
            );
          })}
      {withBus &&
        busStops
          .filter((b) => !highlightRoute || b.routes.includes(highlightRoute))
          .map((b) => (
            <CircleMarker
              key={b.id}
              center={[b.lat, b.lng]}
              radius={5}
              pathOptions={{ color: busColor, fillColor: busColor, fillOpacity: 1 }}
            >
              <Popup>
                <strong>
                  <Bus className="mr-1 inline size-4" aria-hidden="true" />
                  {b.name}
                </strong>
                <br />
                Tuyến: {b.routes.join(", ")}
                <br />
                {walkLabel(b.walkMinutes)} tới ga
              </Popup>
            </CircleMarker>
          ))}
      {net.stations
        .filter((s) => s.lineIds.some((l) => shownLines.includes(l)))
        .map((s) => {
          const color = net.lines.find((l) => l.id === s.lineIds[0])?.colorHex ?? "#64748b";
          const state = stationStates?.[s.id];
          const focused = s.id === focusStationId;
          return (
            <CircleMarker
              key={`${s.id}-${state?.fill ?? ""}-${focused}`}
              center={[s.lat, s.lng]}
              radius={(s.interchange ? 10 : 7) + (focused ? 3 : 0)}
              pathOptions={{
                color: focused ? "#0f172a" : color,
                weight: focused ? 4 : 3,
                fillColor: state?.fill ?? "#ffffff",
                fillOpacity: 1,
              }}
              eventHandlers={{ click: () => onSelectStation?.(s.id) }}
            >
              <Tooltip direction="top" offset={[0, -6]}>
                {s.name}
                {state?.label && ` · ${state.label}`}
              </Tooltip>
              <Popup>
                <strong>Ga {s.name}</strong>
                {s.interchange && " · ga chuyển tuyến"}
                <br />
                {s.code} ·{" "}
                {s.status === "ACTIVE"
                  ? network
                    ? "Hoạt động"
                    : `${s.dailyFlow.toLocaleString("vi-VN")} lượt vào/ngày`
                  : s.status === "MAINTENANCE"
                    ? "Đang bảo trì"
                    : network
                      ? "Tạm ngừng"
                      : "Chưa khai thác"}
                {!network && (
                  <>
                    <br />
                    Trạm buýt kết nối: {stopsForStation(s.id).length}
                  </>
                )}
              </Popup>
            </CircleMarker>
          );
        })}
      {places
        .filter(
          (p) =>
            p.lat !== null &&
            p.lng !== null &&
            (!placeGroup || p.group === placeGroup) &&
            // Lớp xe buýt đã vẽ trạm buýt, không vẽ trùng.
            !(withBus && p.group === "bus"),
        )
        .map((p) => (
          <CircleMarker
            key={`place-${p.key}`}
            center={[p.lat!, p.lng!]}
            radius={p.key === placeKey ? 9 : 6}
            pathOptions={{
              color: p.key === placeKey ? "#0f172a" : "#ffffff",
              weight: p.key === placeKey ? 3 : 2,
              fillColor: PLACE_GROUP_COLORS[p.group],
              fillOpacity: 1,
            }}
          >
            <Tooltip direction="top" offset={[0, -4]}>
              {p.name}
            </Tooltip>
            <Popup>
              <strong>{p.name}</strong>
              <br />
              {PLACE_GROUP_LABELS[p.group]} · {p.kind} · {walkLabel(p.walkMinutes)}
              {p.routes.length > 0 && (
                <>
                  <br />
                  Tuyến: {p.routes.join(", ")}
                </>
              )}
              {p.address && (
                <>
                  <br />
                  {p.address}
                </>
              )}
            </Popup>
          </CircleMarker>
        ))}
      {trains.map((t) => (
        <CircleMarker
          key={t.id}
          center={[t.lat, t.lng]}
          radius={6}
          pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#0f172a", fillOpacity: 1 }}
        >
          <Tooltip direction="top" offset={[0, -4]}>
            {t.label}
          </Tooltip>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
