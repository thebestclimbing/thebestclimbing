import { createAdminClient } from "@/lib/supabase/admin";
import { getTodayISOKST } from "@/lib/date";
import type { Challenge, ClimberType, RankType } from "@/types/database";
import {
  challengeLogs,
  collectStamps,
  countsAsStamp,
  evaluateCondition,
  gradeRank,
  isFullClimb,
  logStatus,
  markRepeats,
  scoreTier,
  SCORE_TITLES,
  type ChallengeCondition,
  type EvalContext,
  type EvalLog,
} from "./evaluate";
import { getRanking, isStackedSeason, loadSeasonPoints, type RankEntry } from "@/lib/rankings";
import { scoreByRoute, totalScore } from "@/lib/season-score";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { rankHint } from "./rank-hint";
import { cleanLook, type ClimberLook } from "./look";
import type { ChallengeState, ChallengeView, HomeRank, HomeStamp, HomeSummary, MemberBadge } from "./types";

export type Admin = ReturnType<typeof createAdminClient>;

export { fetchAll };

export type RouteInfo = {
  id: string;
  name: string;
  wall_type: string;
  grade_value: string;
  grade_detail: string;
  hold_count: number;
  stamp_key: string | null;
  motion_key: string | null;
  archived_at: string | null;
};

const ROUTE_COLUMNS = "id, name, wall_type, grade_value, grade_detail, hold_count, stamp_key, motion_key, archived_at";

export type MemberLog = EvalLog & { seasonId: string | null; stacked: boolean };

export async function loadRoutes(admin: Admin): Promise<RouteInfo[]> {
  return fetchAll<RouteInfo>((a, b) => admin.from("routes").select(ROUTE_COLUMNS).order("id").range(a, b));
}

export const gradeOf = (r: { grade_value: string; grade_detail: string }) => `${r.grade_value}${r.grade_detail}`;

export async function loadMemberLogs(admin: Admin, profileId: string, routes: RouteInfo[]): Promise<MemberLog[]> {
  type Row = {
    id: string; route_id: string; season_id: string | null; progress_hold_count: number; attempt_count: number;
    is_completed: boolean; completion_requested: boolean; rejected_at: string | null; logged_at: string; created_at: string;
    season: { stack_points: boolean } | null;
  };
  const rows = await fetchAll<Row>((a, b) =>
    admin
      .from("exercise_logs")
      .select("id, route_id, season_id, progress_hold_count, attempt_count, is_completed, completion_requested, rejected_at, logged_at, created_at, season:rank_seasons(stack_points)")
      .eq("profile_id", profileId)
      .order("id")
      .range(a, b)
  );
  const byId = new Map(routes.map((r) => [r.id, r]));
  const logs = rows.flatMap((row): MemberLog[] => {
    const route = byId.get(row.route_id);
    if (!route) return [];
    return [{
      id: row.id,
      routeId: route.id,
      seasonId: row.season_id,
      stacked: row.season?.stack_points === true,
      wallType: route.wall_type,
      grade: gradeOf(route),
      holdCount: route.hold_count,
      progress: row.progress_hold_count,
      attempts: row.attempt_count,
      status: logStatus(row),
      loggedAt: row.logged_at,
      createdAt: row.created_at,
    }];
  });
  return markRepeats(logs, (l) => isFullClimb(l.progress, l.holdCount));
}

/** 보관된 코스는 내가 스탬프를 가진 경우에만 전체 개수에 넣는다. */
export function visibleRoutes(routes: RouteInfo[], stampedIds: { has(id: string): boolean }): RouteInfo[] {
  return routes.filter((r) => !r.archived_at || stampedIds.has(r.id));
}

/** 내가 완등한 코스 중 전체 회원에서 가장 먼저 기록한 코스. 날짜를 바꿔 앞지를 수 없게 등록 시각으로 비교한다. */
async function loadFirstAscents(admin: Admin, profileId: string, logs: EvalLog[]): Promise<string[]> {
  const routeIds = [...new Set(logs.filter((l) => countsAsStamp(l.status)).map((l) => l.routeId))];
  if (routeIds.length === 0) return [];
  type Row = { route_id: string; profile_id: string };
  const rows = await fetchAll<Row>((a, b) =>
    admin
      .from("exercise_logs")
      .select("route_id, profile_id")
      .in("route_id", routeIds)
      .or("is_completed.eq.true,completion_requested.eq.true")
      .order("created_at")
      .order("id")
      .range(a, b)
  );
  const first = new Map<string, string>();
  for (const row of rows) if (!first.has(row.route_id)) first.set(row.route_id, row.profile_id);
  return routeIds.filter((id) => first.get(id) === profileId);
}

/** 누구든 완등했거나 인증을 기다리는 코스. 첫 완등을 노릴 수 있는 코스를 고를 때 쓴다. */
export async function loadClaimedRouteIds(admin: Admin): Promise<Set<string>> {
  const rows = await fetchAll<{ route_id: string }>((a, b) =>
    admin
      .from("exercise_logs")
      .select("route_id")
      .or("is_completed.eq.true,completion_requested.eq.true")
      .order("id")
      .range(a, b)
  );
  return new Set(rows.map((r) => r.route_id));
}

const toView = (c: Challenge): ChallengeView => ({
  id: c.id,
  title: c.title,
  description: c.description,
  message: c.message,
  kind: c.kind,
  badgeKey: c.badge_key,
});

export type Evaluation = {
  states: ChallengeState[];
  /** 달성 기록이 저장된 챌린지 (공개 중인 것만) */
  ownedIds: Set<string>;
  logs: MemberLog[];
  routes: RouteInfo[];
  /** 챌린지마다 지금까지 인정된 기록 */
  evidence: Map<string, { condition: ChallengeCondition; logs: EvalLog[] }>;
};

/**
 * 회원의 챌린지를 처음부터 다시 판정한다. 저장하지 않으므로 화면에서 마음껏 불러도 된다.
 * (화면이 달성을 먼저 저장해 버리면 "칭호를 받았어요" 안내가 나갈 기회가 사라진다)
 */
export async function evaluateMember(admin: Admin, profileId: string): Promise<Evaluation> {
  const now = new Date().toISOString();
  const [{ data: profile, error: profileError }, { data: challengeRows, error: challengeError }, { data: ownedRows, error: ownedError }, routes, attendances] =
    await Promise.all([
      admin.from("profiles").select("allow_tease").eq("id", profileId).single(),
      admin.from("challenges").select("*").lte("publish_at", now).order("sort_order").order("created_at"),
      // 비공개로 돌린 챌린지는 판정 대상이 아니므로, 이미 받은 칭호를 회수하지 않도록 제외한다
      admin
        .from("challenge_achievements")
        .select("challenge_id, challenge:challenges!inner(publish_at)")
        .eq("profile_id", profileId)
        .lte("challenge.publish_at", now),
      loadRoutes(admin),
      fetchAll<{ attended_at: string }>((a, b) =>
        admin.from("attendances").select("attended_at").eq("profile_id", profileId).order("id").range(a, b)
      ),
    ]);
  const failed = profileError ?? challengeError ?? ownedError;
  if (failed) throw new Error(failed.message);

  const logs = await loadMemberLogs(admin, profileId, routes);
  const challenges = ((challengeRows ?? []) as Challenge[]).filter((c) => profile?.allow_tease !== false || c.kind !== "tease");
  const needsFirst = challenges.some((c) => c.condition.type === "first_ascent");
  const ctx: EvalContext = {
    logs,
    attendanceDates: attendances.map((a) => a.attended_at.slice(0, 10)),
    firstAscentRouteIds: needsFirst ? await loadFirstAscents(admin, profileId, logs) : [],
    today: getTodayISOKST(),
  };

  const states: ChallengeState[] = challenges.map((c) => {
    const progress = evaluateCondition(c.condition, ctx);
    return { ...toView(c), achieved: progress.achieved, progress };
  });
  const evidence = new Map(challenges.map((c) => [c.id, { condition: c.condition, logs: challengeLogs(c.condition, ctx) }]));
  return { states, ownedIds: new Set((ownedRows ?? []).map((r) => r.challenge_id as string)), logs, routes, evidence };
}

export type SyncResult = Evaluation & { gained: ChallengeView[]; lost: ChallengeView[] };

/** 판정 결과를 저장한다. gained는 부른 쪽이 회원에게 반드시 보여줘야 한다. */
export async function syncChallenges(admin: Admin, profileId: string): Promise<SyncResult> {
  const startedAt = new Date().toISOString();
  const evaluation = await evaluateMember(admin, profileId);
  const { states, ownedIds } = evaluation;
  const achievedIds = new Set(states.filter((s) => s.achieved).map((s) => s.id));
  const newIds = [...achievedIds].filter((id) => !ownedIds.has(id));
  const lostIds = [...ownedIds].filter((id) => !achievedIds.has(id));

  let gained: ChallengeView[] = [];
  if (newIds.length > 0) {
    // 동시에 두 번 실행돼도 실제로 추가된 쪽만 "달성"으로 알린다
    const { data, error } = await admin
      .from("challenge_achievements")
      .upsert(newIds.map((challenge_id) => ({ profile_id: profileId, challenge_id })), {
        onConflict: "profile_id,challenge_id",
        ignoreDuplicates: true,
      })
      .select("challenge_id");
    if (error) throw new Error(error.message);
    const inserted = new Set((data ?? []).map((r) => r.challenge_id as string));
    gained = states.filter((s) => inserted.has(s.id));
  }

  const lost = await revoke(admin, profileId, lostIds);
  await admin.from("profiles").update({ challenges_synced_at: startedAt }).eq("id", profileId);
  return { ...evaluation, gained, lost };
}

async function revoke(admin: Admin, profileId: string, ids: string[]): Promise<ChallengeView[]> {
  if (ids.length === 0) return [];
  const { data } = await admin.from("challenges").select("*").in("id", ids);
  const { error } = await admin.from("challenge_achievements").delete().eq("profile_id", profileId).in("challenge_id", ids);
  if (error) throw new Error(error.message);
  await admin.from("profiles").update({ title_challenge_id: null }).eq("id", profileId).in("title_challenge_id", ids);
  return ((data ?? []) as Challenge[]).map(toView);
}

/** 조건이 깨진 칭호만 회수한다. 본인이 보고 있지 않을 때(반려·삭제) 쓴다. */
export async function revokeBrokenChallenges(admin: Admin, profileId: string): Promise<ChallengeView[]> {
  const { states, ownedIds } = await evaluateMember(admin, profileId);
  const achieved = new Set(states.filter((s) => s.achieved).map((s) => s.id));
  return revoke(admin, profileId, [...ownedIds].filter((id) => !achieved.has(id)));
}

/** 다음 /api/me 때 다시 판정하고 새 칭호를 안내하게 한다. */
export async function requestResync(admin: Admin, profileId: string): Promise<void> {
  await admin.from("profiles").update({ challenges_synced_at: null }).eq("id", profileId);
}

/** 마지막 판정 이후 새로 공개된 챌린지가 있을 때만 다시 판정한다. (오픈 시 과거 기록 소급도 이걸로 처리) */
export async function syncIfStale(admin: Admin, profileId: string, syncedAt: string | null): Promise<ChallengeView[]> {
  if (syncedAt) {
    const { count } = await admin
      .from("challenges")
      .select("id", { count: "exact", head: true })
      .gt("publish_at", syncedAt)
      .lte("publish_at", new Date().toISOString());
    if (!count) return [];
  }
  return (await syncChallenges(admin, profileId)).gained;
}

export async function currentSeasonId(admin: Admin, type: RankType): Promise<string | null> {
  const [year, month] = getTodayISOKST().split("-").map(Number);
  const { data } = await admin
    .from("rank_seasons")
    .select("id")
    .eq("rank_type", type)
    .eq("year", year)
    .lte("start_month", month)
    .gte("end_month", month)
    .limit(1)
    .maybeSingle();
  return data?.id ?? null;
}

/** 이번 시즌의 코스별 점수. 진행 중인 시즌이 없으면 비어 있다. */
export async function seasonPoints(admin: Admin, type: RankType): Promise<Map<string, number>> {
  const seasonId = await currentSeasonId(admin, type);
  if (!seasonId) return new Map();
  return loadSeasonPoints(admin, type, seasonId);
}

/** 이번 시즌 센터랭크 점수로 받은 점수 칭호 (순위와 같은 기준). stacked는 어느 기준표를 쓰는 시즌인지 */
export async function memberScoreTier(admin: Admin, profileId: string): Promise<{ tier: number; stacked: boolean }> {
  const seasonId = await currentSeasonId(admin, "indoor");
  if (!seasonId) return { tier: 0, stacked: true };
  const [logs, points, stacked] = await Promise.all([
    fetchAll<{ route_id: string; round_trip_count: number }>((a, b) =>
      admin.from("exercise_logs").select("route_id, round_trip_count").eq("profile_id", profileId).eq("season_id", seasonId).eq("is_completed", true).order("id").range(a, b)
    ),
    loadSeasonPoints(admin, "indoor", seasonId),
    isStackedSeason(admin, seasonId),
  ]);
  const point = totalScore(scoreByRoute(logs.map((l) => ({ routeId: l.route_id, roundTrips: l.round_trip_count })), points, stacked));
  return { tier: scoreTier(point, stacked), stacked };
}

type BadgeRow = {
  id: string;
  climber_type: ClimberType | null;
  title_score_tier: number | null;
  challenge: { title: string; badge_key: string | null } | { title: string; badge_key: string | null }[] | null;
};

const BADGE_COLUMNS = "id, climber_type, title_score_tier, challenge:challenges!title_challenge_id(title, badge_key)";

/**
 * 회원들이 고른 클라이머 색. 색은 꾸밈일 뿐이라 읽지 못하면(052 마이그레이션 전 포함) 원래 색으로 보여준다.
 */
export async function loadLooks(admin: Admin, ids: string[]): Promise<Record<string, ClimberLook>> {
  const { data, error } = await admin.from("profiles").select("id, climber_look").in("id", ids);
  if (error) {
    console.error("[climber_look]", error.message);
    return {};
  }
  return Object.fromEntries((data ?? []).map((row) => [row.id, cleanLook(row.climber_look)]));
}

function toBadge(row: BadgeRow, look: ClimberLook = {}): MemberBadge {
  const challenge = Array.isArray(row.challenge) ? row.challenge[0] : row.challenge;
  const title = challenge?.title ?? (row.title_score_tier != null ? SCORE_TITLES[row.title_score_tier]?.title : null);
  const badgeKey = challenge ? challenge.badge_key : row.title_score_tier != null ? `score${row.title_score_tier}` : null;
  return { climberType: row.climber_type, look, title: title ?? null, badgeKey };
}

/** 이름 옆에 보여줄 캐릭터와 칭호. 다른 회원에게 공개되는 정보만 담는다. */
export async function getMemberBadges(admin: Admin, ids: string[]): Promise<Record<string, MemberBadge>> {
  if (ids.length === 0) return {};
  // 주소가 너무 길어지지 않게 100명씩 나눠 읽는다
  const parts = Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) => ids.slice(i * 100, (i + 1) * 100));
  const [results, looks] = await Promise.all([
    Promise.all(parts.map((part) => admin.from("profiles").select(BADGE_COLUMNS).in("id", part))),
    Promise.all(parts.map((part) => loadLooks(admin, part))).then((list) => Object.assign({}, ...list) as Record<string, ClimberLook>),
  ]);
  return Object.fromEntries(results.flatMap(({ data, error }) => {
    if (error) throw new Error(error.message);
    return ((data ?? []) as unknown as BadgeRow[]).map((row) => [row.id, toBadge(row, looks[row.id])]);
  }));
}

/** 시즌이 바뀌어 점수가 내려가면 달고 있던 점수 칭호를 뗀다. */
export async function dropStaleScoreTitle(admin: Admin, profileId: string, tier: number | null): Promise<void> {
  if (tier == null || tier <= (await memberScoreTier(admin, profileId)).tier) return;
  await admin.from("profiles").update({ title_score_tier: null }).eq("id", profileId).eq("title_score_tier", tier);
}

const HOME_STAMPS = 6;
const SUGGESTION_COUNT = 3;

/** 이번 시즌 내 센터랭크와 다음 순위 안내. 이미 구한 순위가 있으면 넘겨서 다시 읽지 않게 한다. */
export async function loadHomeRank(admin: Admin, profileId: string, routes: RouteInfo[], logs: MemberLog[], known?: RankEntry[]) {
  const seasonId = await currentSeasonId(admin, "indoor");
  if (!seasonId) return { rank: null as HomeRank | null, pointByRoute: new Map<string, number>() };
  const [pointByRoute, ranking] = await Promise.all([loadSeasonPoints(admin, "indoor", seasonId), known ?? getRanking(admin, "indoor", seasonId)]);

  const mine = ranking.find((r) => r.id === profileId);
  if (!mine) return { rank: null, pointByRoute };
  // 점수를 쌓지 않는 시즌에는 이미 완등했거나 인증을 기다리는 코스를 다시 깨도 점수가 오르지 않는다
  const done = new Set(logs.filter((l) => l.seasonId === seasonId && !l.stacked && countsAsStamp(l.status)).map((l) => l.routeId));
  const open = routes
    .filter((r) => !r.archived_at && !done.has(r.id) && pointByRoute.has(r.id))
    .map((r) => ({ name: r.name, point: pointByRoute.get(r.id)! }));
  const others = ranking.filter((r) => r.id !== profileId).map((r) => r.point);
  return { rank: { rank: mine.rank, point: mine.point, ...rankHint(mine.point, others, open) }, pointByRoute };
}

export async function getHomeSummary(admin: Admin, profileId: string): Promise<HomeSummary> {
  const [{ data: profile }, badges, evaluation] = await Promise.all([
    admin.from("profiles").select("name").eq("id", profileId).single(),
    getMemberBadges(admin, [profileId]),
    evaluateMember(admin, profileId),
  ]);
  const { logs } = evaluation;
  const { rank, pointByRoute } = await loadHomeRank(admin, profileId, evaluation.routes, logs);
  const stamps = collectStamps(logs);
  const routes = visibleRoutes(evaluation.routes, stamps);
  const byId = new Map(evaluation.routes.map((r) => [r.id, r]));
  const toStamp = (r: RouteInfo, count: number, pending: boolean): HomeStamp => ({
    routeId: r.id, name: r.name, grade: gradeOf(r), stampKey: r.stamp_key, count, pending, point: pointByRoute.get(r.id) ?? null,
  });

  // 못 깬 코스 중 가장 많이 올라간 코스, 없으면 가장 쉬운 코스를 먼저 권한다
  const best = new Map<string, number>();
  for (const l of logs) best.set(l.routeId, Math.max(best.get(l.routeId) ?? 0, l.progress / Math.max(1, l.holdCount)));
  const todo = routes
    .filter((r) => !r.archived_at && !stamps.has(r.id))
    .sort((a, b) => (best.get(b.id) ?? 0) - (best.get(a.id) ?? 0) || gradeRank(gradeOf(a)) - gradeRank(gradeOf(b)));
  // 홈을 열 때마다 상위 후보 중 하나를 무작위로 권한다
  const candidates = todo.slice(0, SUGGESTION_COUNT);
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  const recent = [...stamps.values()]
    .sort((a, b) => b.lastAt.localeCompare(a.lastAt))
    .slice(0, HOME_STAMPS)
    .flatMap((s) => {
      const r = byId.get(s.routeId);
      return r ? [toStamp(r, s.count, s.pending === s.count)] : [];
    });

  // 놀리는 챌린지는 "곧 받아요"로 권하지 않는다
  const challenges = evaluation.states
    .filter((s) => !s.achieved && s.kind === "praise")
    .sort((a, b) => b.progress.current / b.progress.target - a.progress.current / a.progress.target)
    .slice(0, 2);

  const badge = badges[profileId];
  return {
    name: profile?.name ?? "",
    climberType: badge?.climberType ?? null,
    look: badge?.look ?? {},
    title: badge?.title ?? null,
    titleBadgeKey: badge?.badgeKey ?? null,
    collected: stamps.size,
    total: routes.length,
    stamps: [...recent, ...todo.slice(0, HOME_STAMPS - recent.length).map((r) => toStamp(r, 0, false))],
    challenges,
    suggestion: pick ? { id: pick.id, name: pick.name, grade: gradeOf(pick), point: pointByRoute.get(pick.id) ?? null } : null,
    rank,
    firstRoutes: logs.length > 0 || todo.length === 0 ? null
      : todo.slice(0, 3).map((r) => ({ id: r.id, name: r.name, grade: gradeOf(r), stampKey: r.stamp_key, holds: r.hold_count })),
  };
}
