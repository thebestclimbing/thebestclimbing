import Link from "next/link";
import { button } from "@/components/ui/kit";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from "@/lib/supabase/server";
import { formatGrade, HOLD_COLOR_LABELS, OUTDOOR_LOCATION_LABELS, OUTDOOR_WALL_TYPE_LABELS, SEASON_HALF_LABELS, WALL_TYPE_LABELS } from "@/types/database";
import type { GradeDetail, GradeValue, HoldColor, OutdoorLocation, OutdoorWallType, RankSeason } from "@/types/database";
import { AdminFrame, AdminTitle } from "../../AdminFrame";
import { formulaPoint } from "@/lib/season-score";
import { seasonStarted } from "@/lib/season-status";
import FormulaButton, { type FormulaRoute } from "./FormulaButton";
import SeasonRoutes, { type SeasonRoute } from "./SeasonRoutes";

export default async function AdminSeasonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdminPage(`/admin/seasons/${id}`);
  const supabase = await createClient();

  const { data: season, error } = await supabase
    .from("rank_seasons")
    .select("id, rank_type, year, half, start_month, end_month, stack_points, point_formula")
    .eq("id", id)
    .single();

  if (error || !season) notFound();

  const s = season as RankSeason;
  const indoor = s.rank_type === "indoor";

  type Point = { id: string; rank_point: number; route: unknown };
  const one = <T,>(route: unknown) => (Array.isArray(route) ? route[0] : route) as T | undefined;
  let available: SeasonRoute[];
  let inSeason: SeasonRoute[];
  let formulaRoutes: FormulaRoute[] = [];
  const formula = s.point_formula;

  if (indoor) {
    type Route = { id: string; wall_type: string; grade_value: string; grade_detail: string; name: string; hold_count: number; rank_point: number | null };
    const [{ data: points }, { data: routes }] = await Promise.all([
      supabase.from("route_season_points").select("id, rank_point, route:routes(id, wall_type, grade_value, grade_detail, name, hold_count)").eq("season_id", s.id),
      supabase.from("routes").select("id, wall_type, grade_value, grade_detail, name, hold_count, rank_point").order("name"),
    ]);
    const label = (r: Route) => `${WALL_TYPE_LABELS[r.wall_type as keyof typeof WALL_TYPE_LABELS] ?? r.wall_type} ${formatGrade(r.grade_value as GradeValue, r.grade_detail as GradeDetail)} ${r.name}`;
    const used = ((points ?? []) as Point[]).flatMap((p) => {
      const route = one<Route>(p.route);
      return route ? [{ p, route }] : [];
    }).sort((a, b) => a.route.name.localeCompare(b.route.name));
    formulaRoutes = used.map(({ p, route: r }) => ({ id: r.id, name: r.name, gradeValue: r.grade_value, gradeDetail: r.grade_detail, holds: r.hold_count, point: p.rank_point }));
    const usedIds = new Set(used.map((u) => u.route.id));
    inSeason = used.map(({ p, route }) => ({ id: p.id, label: label(route), rankPoint: p.rank_point }));
    available = ((routes ?? []) as Route[]).filter((r) => !usedIds.has(r.id)).map((r) => ({ id: r.id, label: label(r), rankPoint: formula ? formulaPoint(formula, r.grade_value, r.grade_detail, r.hold_count) : r.rank_point ?? 0 }));
  } else {
    type Route = { id: string; outdoor_location: string; wall_type: string; grade_value: string; grade_detail: string; hold_color: string; rank_point: number | null };
    const [{ data: points }, { data: routes }] = await Promise.all([
      supabase.from("outdoor_route_season_points").select("id, rank_point, route:outdoor_routes(id, outdoor_location, wall_type, grade_value, grade_detail, hold_color)").eq("season_id", s.id),
      supabase.from("outdoor_routes").select("id, outdoor_location, wall_type, grade_value, grade_detail, hold_color, rank_point").order("created_at", { ascending: false }),
    ]);
    const label = (r: Route) => [
      OUTDOOR_LOCATION_LABELS[r.outdoor_location as OutdoorLocation] ?? r.outdoor_location,
      OUTDOOR_WALL_TYPE_LABELS[r.wall_type as OutdoorWallType] ?? r.wall_type,
      formatGrade(r.grade_value as GradeValue, r.grade_detail as GradeDetail),
      HOLD_COLOR_LABELS[r.hold_color as HoldColor] ?? r.hold_color,
    ].join(" ");
    const used = ((points ?? []) as Point[]).flatMap((p) => {
      const route = one<Route>(p.route);
      return route ? [{ p, route }] : [];
    });
    const usedIds = new Set(used.map((u) => u.route.id));
    inSeason = used.map(({ p, route }) => ({ id: p.id, label: label(route), rankPoint: p.rank_point }));
    available = ((routes ?? []) as Route[]).filter((r) => !usedIds.has(r.id)).map((r) => ({ id: r.id, label: label(r), rankPoint: r.rank_point ?? 0 }));
  }

  return (
    <AdminFrame current="seasons">
      <AdminTitle
        note={formula ? "코스를 골라 시즌에 넣거나 빼요. 점수는 계산식으로 정해져요" : indoor && s.stack_points ? "아직 계산식이 없어 직접 적은 점수를 써요. 계산식을 저장하면 모두 다시 계산돼요" : "문제를 골라 시즌에 넣거나 빼고, 넣은 문제의 점수를 정해요"}
        action={indoor && s.stack_points ? <FormulaButton seasonId={s.id} formula={formula} routes={formulaRoutes} started={seasonStarted(s)} /> : undefined}>{s.year}년 {SEASON_HALF_LABELS[s.half]} ({s.start_month}~{s.end_month}월)</AdminTitle>
      <SeasonRoutes table={indoor ? "route_season_points" : "outdoor_route_season_points"} seasonId={s.id} available={available} inSeason={inSeason} computed={!!formula} searchHint={indoor ? "루트 이름 검색" : "외벽, 난이도, 색상 검색"} />
      <Link href={`/admin/seasons?type=${s.rank_type}`} className={`${button.ghost} mt-3`}>목록으로</Link>
    </AdminFrame>
  );
}
