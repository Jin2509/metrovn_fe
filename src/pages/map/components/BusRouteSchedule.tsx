import { useQuery } from "@tanstack/react-query";
import { LoadState } from "@/components/shared";
import { apiErrorMessage, busScheduleApi } from "@/lib/api";

const dash = (v: string | null | undefined) => v?.replaceAll(" - ", "–") || "—";

/** Thông tin chạy của tuyến đang chọn: nhà xe, giờ hoạt động, giãn cách, giá vé, từng chiều (như mobile). */
export function BusRouteSchedule({ route }: { route: string }) {
  const query = useQuery({
    queryKey: ["bus", "schedule", route],
    queryFn: () => busScheduleApi.schedule(route),
    retry: false,
    staleTime: 10 * 60_000,
  });
  if (query.isPending || query.error)
    return (
      <LoadState
        loading={query.isPending}
        error={query.error ? apiErrorMessage(query.error) : ""}
        onRetry={() => void query.refetch()}
      />
    );
  const s = query.data;
  const info: [string, string][] = [
    ["Đơn vị", s.operator ?? "—"],
    ["Giờ hoạt động", dash(s.operationTime)],
    ["Giãn cách", dash(s.headway)],
    ["Thời gian chạy", s.tripMinutes ? `${s.tripMinutes} phút` : "—"],
    ["Số chuyến/ngày", s.tripsPerDay ? String(s.tripsPerDay) : "—"],
    ["Cự ly", s.distanceKm ? `${s.distanceKm} km` : "—"],
  ];
  return (
    <div className="mt-3 space-y-2 border-t pt-3 text-sm">
      <p className="font-medium">
        Tuyến {s.code} · {s.name}
      </p>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        {info.map(([k, v]) => (
          <div key={k}>
            <dt className="text-muted-foreground">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {s.fares.length > 0 && <p className="text-xs">Giá vé: {s.fares.join(" · ")}</p>}
      {s.directions.map((d) => (
        <p key={`${d.outbound}`} className="rounded-md border p-2 text-xs">
          <span className="font-medium">{d.outbound ? "Lượt đi" : "Lượt về"}:</span> {d.startStop} →{" "}
          {d.endStop}
          <span className="block text-muted-foreground">
            {dash(d.operationTime)} · cách {dash(d.headway)}
            {d.runningMinutes ? ` · ${d.runningMinutes} phút` : ""}
          </span>
        </p>
      ))}
    </div>
  );
}
