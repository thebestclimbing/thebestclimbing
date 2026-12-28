import type { createAdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { getTodayISOKST } from "@/lib/date";
import { rankBy } from "@/lib/rank-order";
import { SEASON_HALF_LABELS } from "@/types/database";
import type { RankSeason, RankType } from "@/types/database";

type Admin = ReturnType<typeof createAdminClient>;

/** 이번 시즌에 승인된 완등만 센다. 같은 코스는 한 번만 */
export type RankEntry = { id: string; name: string; point: number; count: number; rank: number };

const SOURCE = {
  indoor: { logs: "exercise_logs", route: "route_id", points: "route_season_points" },
  outdoor: { logs: "outdoor_exercise_logs", route: "outdoor_route_id", points: "outdoor_route_season_points" },
} as const;

/** 시즌의 코스별 점수 */
export async function loadSeasonPoints(admin: Admin, type: RankType, seasonId: string): Promise<Map<string, number>> {
  const rows = await fetchAll<{ route_id: string; rank_point: number }>((a, b) =>
    admin.from(SOURCE[type].points).select("route_id, rank_point").eq("season_id", seasonId).order("route_id").range(a, b)
  );
  return new Map(rows.map((r) => [r.route_id, r.rank_point]));
}

/** 전체 회원의 시즌 순위. 기록이 없는 회원은 0점으로 맨 뒤에 있다. */
export async function getRanking(admin: Admin, type: RankType, seasonId: string): Promise<RankEntry[]> {
  const { logs: table, route } = SOURCE[type];
  const [profiles, logs, points] = await Promise.all([
    fetchAll<{ id: string; name: string | null }>((a, b) => admin.from("profiles").select("id, name").order("name").order("id").range(a, b)),
    fetchAll<{ profile_id: string; route: string }>((a, b) =>
      admin.from(table).select(`profile_id, route:${route}`).eq("is_completed", true).eq("season_id", seasonId).order("id").range(a, b)
    ),
    loadSeasonPoints(admin, type, seasonId),
  ]);
  const done = new Map<string, Set<string>>();
  for (const l of logs) done.set(l.profile_id, (done.get(l.profile_id) ?? new Set()).add(l.route));

  const rows = profiles.map((p) => {
    const routes = [...(done.get(p.id) ?? [])];
    return {
      id: p.id,
      name: p.name ?? "(알 수 없음)",
      point: routes.reduce((sum, r) => sum + (points.get(r) ?? 0), 0),
      count: routes.length,
    };
  });
  return rankBy(rows, "point");
}

export type Season = { id: string; label: string; current: boolean };

/** 최근 시즌부터 */
export async function loadSeasons(admin: Admin, type: RankType): Promise<Season[]> {
  const { data, error } = await admin
    .from("rank_seasons")
    .select("id, year, half, start_month, end_month")
    .eq("rank_type", type)
    .order("year", { ascending: false })
    .order("start_month", { ascending: false });
  if (error) throw new Error(error.message);
  const [year, month] = getTodayISOKST().split("-").map(Number);
  return ((data ?? []) as RankSeason[]).map((s) => ({
    id: s.id,
    label: `${s.year} ${SEASON_HALF_LABELS[s.half]}`,
    current: s.year === year && s.start_month <= month && month <= s.end_month,
  }));
}

/** 주소의 시즌 → 진행 중인 시즌 → 가장 최근 시즌 */
export const pickSeason = (seasons: Season[], id?: string): Season | undefined =>
  seasons.find((s) => s.id === id) ?? seasons.find((s) => s.current) ?? seasons[0];
