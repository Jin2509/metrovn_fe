import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { apiErrorMessage, busScheduleApi } from "@/lib/api";

/** Giờ hiện tại dạng phút trong ngày, để chỉ giữ các chuyến chưa qua (mobile cũng hiện "xe sắp đến"). */
const minutesOfDay = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
};

/** Xe buýt sắp đến các trạm quanh ga, cùng nguồn với màn "Xe buýt sắp đến" của mobile. */
export function BusDeparturesPanel({ stationId }: { stationId: string }) {
  const query = useQuery({
    queryKey: ["bus", "departures", stationId],
    queryFn: () => busScheduleApi.departures(Number(stationId)),
    retry: false,
    staleTime: 60_000,
  });
  if (query.isPending) return <p className="text-xs text-muted-foreground">Đang tải xe sắp đến…</p>;
  if (query.error)
    return (
      <p className="text-xs text-amber-600" role="status">
        Chưa tải được xe buýt sắp đến: {apiErrorMessage(query.error)}
      </p>
    );
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const rows = (query.data ?? []).map((d) => ({
    ...d,
    next: d.times.filter((t) => (minutesOfDay(t) ?? -1) >= nowMin).slice(0, 3),
  }));
  return (
    <div className="space-y-1.5">
      <h3 className="font-medium">Xe buýt sắp đến</h3>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">Không có chuyến nào trong thời gian tới.</p>
      ) : (
        <ul className="max-h-48 space-y-1.5 overflow-y-auto p-0.5">
          {rows.map((d) => (
            <li
              key={`${d.routeId}:${d.stopId}:${d.outbound}`}
              className="rounded-md border p-2 text-xs"
            >
              <span className="flex items-center gap-2">
                <Badge className="bg-bus text-primary-foreground">{d.code}</Badge>
                <span className="font-medium">Đi {d.toward || "—"}</span>
              </span>
              <span className="mt-0.5 block text-muted-foreground">
                {d.stopName ? `Trạm ${d.stopName} · ` : ""}
                {d.next.length ? d.next.join(" · ") : "Hết chuyến hôm nay"}
                {d.headway ? ` · cách ${d.headway.replaceAll(" - ", "–")}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
