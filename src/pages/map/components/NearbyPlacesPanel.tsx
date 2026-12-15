import { Bus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  PLACE_GROUPS,
  PLACE_GROUP_COLORS,
  PLACE_GROUP_LABELS,
  walkLabel,
  type NearbyPlace,
  type PlaceGroup,
} from "@/lib/nearby";

/**
 * Mục "Quanh ga" giống mobile: hàng nhóm kèm số lượng (chỉ hiện nhóm có dữ liệu, chạm lại nhóm đang chọn
 * thì bỏ lọc), bên dưới là danh sách gần nhất trước. Chọn một dòng thì ghim trên bản đồ nổi bật theo.
 */
export function NearbyPlacesPanel({
  places,
  loading,
  missing,
  group,
  onGroup,
  placeKey,
  onPlace,
}: {
  places: NearbyPlace[];
  loading: boolean;
  missing: string[];
  group: PlaceGroup | null;
  onGroup: (g: PlaceGroup | null) => void;
  placeKey: string | null;
  onPlace: (key: string | null) => void;
}) {
  if (loading) return <p className="text-muted-foreground">Đang tải trạm buýt và tiện ích…</p>;
  const shown = places.filter((p) => !group || p.group === group);
  const chip = "rounded-full border px-2.5 py-1 text-xs hover:bg-muted";
  return (
    <div className="space-y-2">
      {missing.length > 0 && (
        <p className="text-xs text-amber-600" role="status">
          Chưa tải được {missing.join(" và ")}; danh sách dưới đây có thể thiếu.
        </p>
      )}
      {places.length === 0 ? (
        <p className="text-muted-foreground">Chưa có dữ liệu tiện ích quanh ga</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              aria-pressed={!group}
              className={cn(chip, !group && "bg-primary text-primary-foreground")}
              onClick={() => onGroup(null)}
            >
              Tất cả ({places.length})
            </button>
            {PLACE_GROUPS.map((g) => {
              const n = places.filter((p) => p.group === g).length;
              return n ? (
                <button
                  key={g}
                  type="button"
                  aria-pressed={group === g}
                  className={cn(
                    chip,
                    "flex items-center gap-1.5",
                    group === g && "ring-2 ring-ring",
                  )}
                  onClick={() => onGroup(g)}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ background: PLACE_GROUP_COLORS[g] }}
                  />
                  {PLACE_GROUP_LABELS[g]} ({n})
                </button>
              ) : null;
            })}
          </div>
          <ul className="max-h-72 space-y-1.5 overflow-y-auto p-0.5">
            {shown.map((p) => (
              <li key={p.key}>
                <button
                  type="button"
                  aria-pressed={p.key === placeKey}
                  onClick={() => onPlace(p.key === placeKey ? null : p.key)}
                  className={cn(
                    "w-full rounded-md border p-2 text-left hover:bg-muted",
                    p.key === placeKey && "ring-2 ring-ring",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: PLACE_GROUP_COLORS[p.group] }}
                    />
                    <span className="font-medium">{p.name}</span>
                    {p.group === "bus" && <Bus className="size-3.5 text-bus" aria-hidden="true" />}
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    {p.kind} · {walkLabel(p.walkMinutes)}
                    {p.routes.map((r) => (
                      <Badge key={r} className="bg-bus px-1.5 py-0 text-primary-foreground">
                        {r}
                      </Badge>
                    ))}
                  </span>
                  {p.address && (
                    <span className="block text-xs text-muted-foreground">{p.address}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
