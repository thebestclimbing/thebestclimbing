import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SEASON_HALF_LABELS } from "@/types/database";
import type { RankSeason } from "@/types/database";
import IndoorSeasonShuffle from "./IndoorSeasonShuffle";
import OutdoorSeasonShuffle from "./OutdoorSeasonShuffle";

export default async function AdminSeasonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin/seasons/" + id);

  const { data: myProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (myProfile?.role !== "admin") redirect("/");

  const { data: season, error } = await supabase
    .from("rank_seasons")
    .select("id, rank_type, year, half, start_month, end_month")
    .eq("id", id)
    .single();

  if (error || !season) notFound();

  const s = season as RankSeason;
  const seasonLabel = `${s.year}년 ${SEASON_HALF_LABELS[s.half]} (${s.start_month}~${s.end_month}월)`;

  let content: React.ReactNode;
  if (s.rank_type === "indoor") {
    const [{ data: inSeasonPoints }, { data: allRoutes }] = await Promise.all([
      supabase
        .from("route_season_points")
        .select("id, rank_point, route:routes(id, wall_type, grade_value, grade_detail, name, hold_count)")
        .eq("season_id", s.id),
      supabase
        .from("routes")
        .select("id, wall_type, grade_value, grade_detail, name, hold_count, rank_point")
        .order("name"),
    ]);

    type RouteOption = { id: string; wall_type: string; grade_value: string; grade_detail: string; name: string; hold_count: number; rank_point: number | null };
    const inSeason = (inSeasonPoints ?? [])
      .map((p) => {
        const route = Array.isArray(p.route) ? p.route[0] : p.route;
        return route ? { pointId: p.id as string, rankPoint: p.rank_point as number, route: route as RouteOption } : null;
      })
      .filter((r): r is { pointId: string; rankPoint: number; route: RouteOption } => r !== null)
      .sort((a, b) => a.route.name.localeCompare(b.route.name));
    const inSeasonRouteIds = new Set(inSeason.map((r) => r.route.id));
    const available = ((allRoutes ?? []) as RouteOption[]).filter((r) => !inSeasonRouteIds.has(r.id));

    content = <IndoorSeasonShuffle seasonId={s.id} available={available} inSeason={inSeason} />;
  } else {
    const [{ data: inSeasonPoints }, { data: allRoutes }] = await Promise.all([
      supabase
        .from("outdoor_route_season_points")
        .select("id, rank_point, route:outdoor_routes(id, outdoor_location, wall_type, grade_value, grade_detail, hold_color, clip_count)")
        .eq("season_id", s.id),
      supabase
        .from("outdoor_routes")
        .select("id, outdoor_location, wall_type, grade_value, grade_detail, hold_color, clip_count, rank_point")
        .order("created_at", { ascending: false }),
    ]);

    type RouteOption = {
      id: string;
      outdoor_location: string;
      wall_type: string;
      grade_value: string;
      grade_detail: string;
      hold_color: string;
      clip_count: number;
      rank_point: number | null;
    };
    const inSeason = (inSeasonPoints ?? [])
      .map((p) => {
        const route = Array.isArray(p.route) ? p.route[0] : p.route;
        return route ? { pointId: p.id as string, rankPoint: p.rank_point as number, route: route as RouteOption } : null;
      })
      .filter((r): r is { pointId: string; rankPoint: number; route: RouteOption } => r !== null);
    const inSeasonRouteIds = new Set(inSeason.map((r) => r.route.id));
    const available = ((allRoutes ?? []) as RouteOption[]).filter((r) => !inSeasonRouteIds.has(r.id));

    content = <OutdoorSeasonShuffle seasonId={s.id} available={available} inSeason={inSeason} />;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-2 text-2xl font-bold text-[var(--chalk)]">{seasonLabel} 문제 관리</h1>
      <p className="mb-6 text-sm text-[var(--chalk-muted)]">
        왼쪽에서 문제를 선택해 추가하거나, 오른쪽에서 선택해 제외할 수 있습니다. 점수는 추가된 뒤 오른쪽에서 입력합니다.
      </p>
      {content}
      <p className="mt-6">
        <Link
          href={`/admin/seasons?type=${s.rank_type}`}
          className="text-sm text-[var(--chalk-muted)] underline hover:text-[var(--chalk)]"
        >
          시즌관리로
        </Link>
      </p>
    </div>
  );
}
