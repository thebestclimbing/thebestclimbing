import { EmptyNote } from "@/components/ui/kit";
import { outdoorRouteName, UNIT } from "@/lib/climb-logs";
import { gradeOf } from "@/lib/gamification/server";
import type { LogKind } from "@/lib/gamification/types";
import { climbPoint } from "@/lib/season-score";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { requireAdminPage } from "@/lib/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { OUTDOOR_WALL_TYPE_LABELS, WALL_TYPE_LABELS } from "@/types/database";
import type { OutdoorWallType, WallType } from "@/types/database";
import { AdminFrame, AdminTitle } from "../AdminFrame";
import CompletionList, { type PendingCompletion } from "./CompletionList";

const COMMON = "id, logged_at, created_at, season_id, round_trip_count, profile:profiles(name), season:rank_seasons(stack_points)";
const SOURCE = {
  indoor: { table: "exercise_logs", points: "route_season_points", columns: `${COMMON}, progress:progress_hold_count, route:routes(id, name, wall_type, grade_value, grade_detail, total:hold_count)` },
  outdoor: { table: "outdoor_exercise_logs", points: "outdoor_route_season_points", columns: `${COMMON}, progress:progress_clip_count, route:outdoor_routes(id, outdoor_location, hold_color, wall_type, grade_value, grade_detail, total:clip_count)` },
} as const;

type Row = {
  id: string; logged_at: string; created_at: string; season_id: string; round_trip_count: number; progress: number;
  profile: { name: string } | null;
  season: { stack_points: boolean } | null;
  route: { id: string; name?: string; outdoor_location?: string; hold_color?: string; wall_type: string; grade_value: string; grade_detail: string; total: number };
};

async function loadPending(kind: LogKind): Promise<(PendingCompletion & { at: string })[]> {
  const admin = createAdminClient();
  const { table, points, columns } = SOURCE[kind];
  const rows = await fetchAll<Row>((a, b) =>
    admin.from(table).select(columns).eq("completion_requested", true).eq("is_completed", false).order("id").range(a, b)
  );
  if (rows.length === 0) return [];
  const seasons = [...new Set(rows.map((r) => r.season_id))];
  const pointRows = await fetchAll<{ route_id: string; season_id: string; rank_point: number }>((a, b) =>
    admin.from(points).select("route_id, season_id, rank_point").in("season_id", seasons).order("id").range(a, b)
  );
  const pointOf = new Map(pointRows.map((p) => [`${p.season_id}-${p.route_id}`, p.rank_point]));
  return rows.map((r) => {
    const wall = kind === "indoor" ? WALL_TYPE_LABELS[r.route.wall_type as WallType] : OUTDOOR_WALL_TYPE_LABELS[r.route.wall_type as OutdoorWallType];
    const point = pointOf.get(`${r.season_id}-${r.route.id}`);
    return {
      id: r.id,
      kind,
      at: `${r.logged_at} ${r.created_at}`,
      title: `${r.profile?.name ?? "-"} · ${r.route.name ?? outdoorRouteName(r.route)}`,
      note: [
        r.logged_at, wall ?? r.route.wall_type, gradeOf(r.route), `${r.progress}/${r.route.total}${UNIT[kind]}`,
        r.round_trip_count > 0 && `왕복 ${r.round_trip_count}회`,
        point == null ? "시즌에 없는 코스 (0점)" : `${climbPoint(point, r.round_trip_count, r.season?.stack_points === true).toLocaleString()}점`,
      ].filter(Boolean).join(" · "),
    };
  });
}

export default async function AdminCompletionsPage() {
  await requireAdminPage("/admin/completions");
  const [indoor, outdoor] = await Promise.all([loadPending("indoor"), loadPending("outdoor")]);
  const rows = [...indoor, ...outdoor].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <AdminFrame current="completions">
      <AdminTitle note="인증하면 점수가 반영되고, 인증하지 않으면 스탬프가 빠져요. 결과는 회원이 다음에 접속할 때 안내돼요.">완등 인증 {rows.length}건</AdminTitle>
      {rows.length === 0 ? <EmptyNote>기다리는 완등이 없어요</EmptyNote> : <CompletionList rows={rows} />}
    </AdminFrame>
  );
}
