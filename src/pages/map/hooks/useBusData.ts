import { useQueries, useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { apiErrorMessage, busApi } from "@/lib/api";
import { MAP_BUS_LIMIT, MAP_BUS_RADIUS_KM, toBusStops } from "@/lib/nearby";
import { replaceBusData, type BusStop, type Station } from "@/stores/metro";

const BUS_KEY = ["bus"] as const;

/**
 * Lớp xe buýt trên bản đồ, cùng quy ước với mobile (`fetchBusStops`): mỗi ga lấy tối đa
 * `MAP_BUS_LIMIT` trạm trong `MAP_BUS_RADIUS_KM`, gộp các tuyến theo `stopId`, và một trạm gần hai ga
 * chỉ tính một lần (thuộc ga xuất hiện trước).
 */
export function mapBusStops(
  stations: Station[],
  rowsByStation: (Parameters<typeof toBusStops>[0] | undefined)[],
) {
  const seen = new Set<string>();
  const out: BusStop[] = [];
  stations.forEach((station, i) => {
    for (const stop of toBusStops(rowsByStation[i] ?? [])) {
      if (seen.has(stop.id)) continue;
      seen.add(stop.id);
      out.push({ ...stop, stationId: station.id });
    }
  });
  return out;
}

/** Tuyến buýt và trạm buýt quanh từng ga (dữ liệu bên ngoài, chỉ tải khi bật lớp xe buýt). */
export function useBusData(stations: Station[], enabled: boolean) {
  const routes = useQuery({
    queryKey: [...BUS_KEY, "routes"],
    queryFn: busApi.routes,
    enabled,
    retry: false,
    staleTime: 10 * 60_000,
  });
  const stops = useQueries({
    queries: stations.map((station) => ({
      queryKey: [...BUS_KEY, "station", station.id, MAP_BUS_RADIUS_KM, MAP_BUS_LIMIT],
      queryFn: () => busApi.forStation(Number(station.id), MAP_BUS_RADIUS_KM, MAP_BUS_LIMIT),
      enabled,
      retry: false,
      staleTime: 10 * 60_000,
    })),
  });
  const key = [routes.dataUpdatedAt, ...stops.map((q) => q.dataUpdatedAt)].join(",");
  useEffect(() => {
    if (!routes.data) return;
    replaceBusData(
      routes.data.map((r) => ({
        code: r.code,
        name: r.name,
        description: r.description ?? "",
        routeId: r.routeId,
      })),
      mapBusStops(
        stations,
        stops.map((q) => q.data),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const error = routes.error ?? stops.find((q) => q.error)?.error;
  return {
    loading: enabled && (routes.isPending || stops.some((q) => q.isPending)),
    error: error ? apiErrorMessage(error) : "",
  };
}
