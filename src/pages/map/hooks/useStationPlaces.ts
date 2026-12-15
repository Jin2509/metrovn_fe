import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { busApi, facilitiesApi } from "@/lib/api";
import { nearbyPlaces, type PlaceGroup } from "@/lib/nearby";

const PLACES_KEY = ["station-places"] as const;

/**
 * "Quanh ga" của một ga, như màn chi tiết ga trên mobile (`fetchStationDetail`): trạm buýt và tiện ích
 * lấy song song theo mặc định của backend. Hai nguồn này là dịch vụ ngoài nên lỗi thì để trống từng phần,
 * không làm hỏng cả khung; `partial` cho giao diện báo rõ phần nào chưa tải được.
 */
export function useStationPlaces(stationId: string | null) {
  const id = stationId === null ? null : Number(stationId);
  const bus = useQuery({
    queryKey: [...PLACES_KEY, "bus", id],
    queryFn: () => busApi.forStation(id!),
    enabled: id !== null,
    retry: false,
    staleTime: 10 * 60_000,
  });
  const facilities = useQuery({
    queryKey: [...PLACES_KEY, "facilities", id],
    queryFn: () => facilitiesApi.forStation(id!),
    enabled: id !== null,
    retry: false,
    staleTime: 10 * 60_000,
  });
  const places = useMemo(
    () => nearbyPlaces(bus.data ?? [], facilities.data ?? []),
    [bus.data, facilities.data],
  );
  const [group, setGroup] = useState<PlaceGroup | null>(null);
  const [placeKey, setPlaceKey] = useState<string | null>(null);
  return {
    places,
    loading: id !== null && (bus.isPending || facilities.isPending),
    missing: [bus.isError && "trạm xe buýt", facilities.isError && "tiện ích"].filter(
      (x): x is string => !!x,
    ),
    group,
    /** Chạm lại nhóm đang chọn thì bỏ lọc (như `PlaceCategoryBar` của mobile). */
    setGroup: (next: PlaceGroup | null) => {
      setGroup((cur) => (cur === next ? null : next));
      setPlaceKey(null);
    },
    placeKey,
    selectPlace: setPlaceKey,
    /** Đổi ga thì bỏ lọc nhóm và dòng đang chọn của ga trước. */
    reset: () => {
      setGroup(null);
      setPlaceKey(null);
    },
  };
}
