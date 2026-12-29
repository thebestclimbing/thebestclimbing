import { fetchAll, gradeOf, type Admin } from "@/lib/gamification/server";
import { isFullClimb, logStatus, markRepeats, repeatStatus, type LogStatus } from "@/lib/gamification/evaluate";
import type { LogKind } from "@/lib/gamification/types";
import { HOLD_COLOR_LABELS, OUTDOOR_LOCATION_LABELS, OUTDOOR_WALL_TYPE_LABELS, WALL_TYPE_LABELS } from "@/types/database";
import type { HoldColor, OutdoorLocation, OutdoorWallType, WallType } from "@/types/database";

/** 실내/외벽 기록을 화면에서 같은 모양으로 다루기 위한 형태 */
export type ClimbLog = {
  id: string;
  profileId: string;
  routeId: string;
  seasonId: string | null;
  /** 완등마다 인증받고 점수가 쌓이는 시즌의 기록 */
  stacked: boolean;
  name: string;
  wall: string;
  grade: string;
  /** 코스의 전체 홀드/클립 수 */
  total: number;
  stampKey: string | null;
  progress: number;
  attempts: number;
  roundTrips: number;
  loggedAt: string;
  memo: string | null;
  status: LogStatus;
};

export const UNIT: Record<LogKind, string> = { indoor: "홀드", outdoor: "클립" };
export const logPath = (kind: LogKind, id?: string) => `/exercise${kind === "outdoor" ? "/outdoor" : ""}${id ? `/${id}` : ""}`;

const COMMON = "id, profile_id, season_id, attempt_count, is_completed, completion_requested, rejected_at, round_trip_count, logged_at, memo, season:rank_seasons(stack_points)";
const SOURCE = {
  indoor: {
    table: "exercise_logs",
    routeId: "route_id",
    columns: `${COMMON}, progress:progress_hold_count, route:routes(id, name, wall_type, grade_value, grade_detail, total:hold_count, stamp_key)`,
  },
  outdoor: {
    table: "outdoor_exercise_logs",
    routeId: "outdoor_route_id",
    columns: `${COMMON}, progress:progress_clip_count, route:outdoor_routes(id, outdoor_location, hold_color, wall_type, grade_value, grade_detail, total:clip_count)`,
  },
} as const;

type RouteRow = {
  id: string; name?: string; outdoor_location?: string; hold_color?: string; wall_type: string;
  grade_value: string; grade_detail: string; total: number; stamp_key?: string | null;
};
/** 기록에 함께 읽어 온 시즌 규칙 */
export type SeasonRule = { stack_points: boolean } | { stack_points: boolean }[] | null;
export const isStacked = (season: SeasonRule) => (Array.isArray(season) ? season[0] : season)?.stack_points === true;

type Row = {
  id: string; profile_id: string; season_id: string | null; attempt_count: number; is_completed: boolean; completion_requested: boolean;
  rejected_at: string | null; round_trip_count: number; logged_at: string; memo: string | null; progress: number;
  route: RouteRow | RouteRow[] | null;
  season: SeasonRule;
};

export function outdoorRouteName(r: { outdoor_location?: string; hold_color?: string }): string {
  const place = OUTDOOR_LOCATION_LABELS[r.outdoor_location as OutdoorLocation] ?? r.outdoor_location ?? "";
  return `${place} ${HOLD_COLOR_LABELS[r.hold_color as HoldColor] ?? r.hold_color ?? ""}`.trim();
}

function toLog(kind: LogKind, row: Row): ClimbLog[] {
  const route = Array.isArray(row.route) ? row.route[0] : row.route;
  if (!route) return [];
  const wall = kind === "indoor" ? WALL_TYPE_LABELS[route.wall_type as WallType] : OUTDOOR_WALL_TYPE_LABELS[route.wall_type as OutdoorWallType];
  return [{
    id: row.id,
    profileId: row.profile_id,
    routeId: route.id,
    seasonId: row.season_id,
    stacked: isStacked(row.season),
    name: route.name ?? outdoorRouteName(route),
    wall: wall ?? route.wall_type,
    grade: gradeOf(route),
    total: route.total,
    stampKey: route.stamp_key ?? null,
    progress: row.progress,
    attempts: row.attempt_count,
    roundTrips: row.round_trip_count,
    loggedAt: row.logged_at,
    memo: row.memo,
    status: logStatus(row),
  }];
}

/** 회원의 기록. 최근 운동일부터. seasonId를 넘기면 그 시즌 기록만 */
export async function loadClimbLogs(admin: Admin, kind: LogKind, profileId: string, seasonId?: string): Promise<ClimbLog[]> {
  const { table, columns } = SOURCE[kind];
  const rows = await fetchAll<Row>((a, b) => {
    const query = admin.from(table).select(columns).eq("profile_id", profileId);
    return (seasonId ? query.eq("season_id", seasonId) : query)
      .order("logged_at", { ascending: false }).order("created_at", { ascending: false }).order("id").range(a, b);
  });
  return markRepeats(rows.flatMap((r) => toLog(kind, r)), (l) => isFullClimb(l.progress, l.total));
}

/** 코스당 한 번만 인증하는 시즌용. 이 시즌에 이미 완등 인증을 받은 코스면 처음 인증받은 기록의 운동일, 아니면 null. 받았으면 그 시즌에는 다시 요청할 필요가 없다. */
export async function seasonCertifiedAt(admin: Admin, kind: LogKind, profileId: string, routeId: string, seasonId: string | null): Promise<string | null> {
  if (!seasonId) return null;
  const { table, routeId: column } = SOURCE[kind];
  const { data, error } = await admin
    .from(table)
    .select("logged_at")
    .eq("profile_id", profileId)
    .eq(column, routeId)
    .eq("season_id", seasonId)
    .eq("is_completed", true)
    .order("logged_at")
    .limit(1);
  if (error) throw new Error(error.message);
  return (data?.[0]?.logged_at as string | undefined) ?? null;
}

/** 볼 권한이 없거나 없는 기록이면 null. 남의 기록은 관리자만 본다. */
export async function loadClimbLog(admin: Admin, kind: LogKind, id: string, viewerId: string): Promise<(ClimbLog & { certifiedAt: string | null }) | null> {
  const { table, columns } = SOURCE[kind];
  const { data } = await admin.from(table).select(columns).eq("id", id).maybeSingle();
  const log = data ? toLog(kind, data as unknown as Row)[0] : undefined;
  if (!log) return null;
  if (log.profileId !== viewerId) {
    const { data: viewer } = await admin.from("profiles").select("role").eq("id", viewerId).single();
    if (viewer?.role !== "admin") return null;
  }
  const certifiedAt = log.stacked ? null : await seasonCertifiedAt(admin, kind, log.profileId, log.routeId, log.seasonId);
  return { ...log, certifiedAt, status: repeatStatus(log.status, isFullClimb(log.progress, log.total), log.loggedAt, certifiedAt) };
}
