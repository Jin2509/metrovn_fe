import { describe, expect, it } from "vitest";
import type { BusStop, Facility } from "@/lib/api";
import { mapBusStops } from "@/pages/map/hooks/useBusData";
import type { Station } from "@/stores/metro";
import {
  MAP_BUS_LIMIT,
  MAP_BUS_RADIUS_KM,
  amenityKind,
  nearbyPlaces,
  toBusStops,
  walkMinutes,
} from "./nearby";

const stop = (over: Partial<BusStop>): BusStop => ({
  key: "BUS_STOP:1",
  stopId: "1",
  name: "Trạm 1",
  latitude: 10.77,
  longitude: 106.7,
  distanceMeters: 120,
  routeCode: null,
  routeName: null,
  routes: [],
  arrivalMinutes: null,
  ...over,
});

const facility = (over: Partial<Facility>): Facility => ({
  id: "f1",
  key: "FACILITY:f1",
  name: "Quán cà phê",
  category: "FOOD",
  subCategory: null,
  latitude: 10.77,
  longitude: 106.7,
  distanceMeters: 200,
  address: null,
  source: null,
  ...over,
});

describe("quy ước Quanh ga giống mobile", () => {
  it("dùng bán kính 0,5 km và tối đa 5 trạm mỗi ga cho lớp xe buýt", () => {
    expect(MAP_BUS_RADIUS_KM).toBe(0.5);
    expect(MAP_BUS_LIMIT).toBe(5);
  });

  it("đi bộ 75 m/phút, làm tròn lên, tối thiểu 1 phút", () => {
    expect(walkMinutes(0)).toBe(1);
    expect(walkMinutes(null)).toBe(1);
    expect(walkMinutes(75)).toBe(1);
    expect(walkMinutes(76)).toBe(2);
    expect(walkMinutes(160)).toBe(3);
  });

  it("gộp các dòng cùng stopId thành một trạm, gộp tuyến", () => {
    const rows = [
      stop({ routes: ["8"] }),
      stop({ routes: [], routeCode: "19, 8" }),
      stop({ stopId: "2", name: "Trạm 2", routes: ["3"] }),
    ];
    const out = toBusStops(rows);
    expect(out).toHaveLength(2);
    expect(out[0].routes).toEqual(["8", "19"]);
  });

  it("loại TRANSPORT, các nhóm còn lại ánh xạ như mobile", () => {
    expect(amenityKind("TRANSPORT")).toBeNull();
    expect(amenityKind("BANK")).toBe("atm");
    expect(amenityKind("HEALTH")).toBe("hospital");
    expect(amenityKind("ENTERTAINMENT")).toBe("landmark");
    expect(amenityKind("OTHER")).toBe("landmark");
  });

  it("gộp trạm buýt và tiện ích, gần nhất trước, bỏ tiện ích TRANSPORT", () => {
    const places = nearbyPlaces(
      [stop({ distanceMeters: 300, routes: ["8"] })],
      [
        facility({ distanceMeters: 100 }),
        facility({ id: "f2", name: "Bãi xe", category: "TRANSPORT" }),
      ],
    );
    expect(places.map((p) => p.group)).toEqual(["food", "bus"]);
    expect(places).toHaveLength(2);
  });

  it("một trạm gần hai ga chỉ tính một lần, thuộc ga đứng trước", () => {
    const st = (id: string) => ({ id }) as Station;
    const out = mapBusStops(
      [st("1"), st("2")],
      [[stop({ routes: ["8"] })], [stop({ routes: ["8"] }), stop({ stopId: "9", name: "Trạm 9" })]],
    );
    expect(out.map((b) => [b.id, b.stationId])).toEqual([
      ["1", "1"],
      ["9", "2"],
    ]);
  });
});
