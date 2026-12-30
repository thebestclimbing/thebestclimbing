import { formatMonthDay } from "@/lib/date";
import { availableRouteIds, countsAsStamp, totalAttempts, type ConditionType, type EvalLog } from "@/lib/gamification/evaluate";
import { gradeOf, type Evaluation, type RouteInfo } from "@/lib/gamification/server";
import { WALL_TYPE_LABELS, type WallType } from "@/types/database";

export type ChallengeRoute = {
  id: string;
  name: string;
  stampKey: string | null;
  /** 벽 · 난이도 */
  info: string;
  /** 이 챌린지에 인정된 기록 요약 */
  note: string;
  tag: "완등" | "인증 대기" | null;
};

export type ChallengeDetail = {
  /** null이면 코스와 상관없는 챌린지 */
  heading: string | null;
  routes: ChallengeRoute[];
  /** 앞으로 진행할 수 있는 코스. 이미 받았거나 코스를 권하지 않는 챌린지는 null */
  available: ChallengeRoute[] | null;
};

const HEADINGS: Record<ConditionType, string | null> = {
  routes_all: "완등한 코스",
  completed_routes: "완등한 코스",
  first_ascent: "가장 먼저 완등한 코스",
  persistent: "끝내 완등한 코스",
  same_route_streak: "연속으로 오른 코스",
  wall_streak: "연속으로 오른 코스",
  tried_routes: "도전한 코스",
  near_miss: "아깝게 놓친 코스",
  attendance_month: null,
};

/** logs는 같은 코스의 기록이고 날짜순이다. */
function note(type: ConditionType, logs: EvalLog[]): string {
  switch (type) {
    case "persistent":
      return `${totalAttempts(logs)}번 ${logs.some((l) => countsAsStamp(l.status)) ? "도전 끝에 완등" : "도전 중"}`;
    case "same_route_streak":
    case "wall_streak":
      return `${logs.length}번 기록`;
    case "near_miss":
      return `${logs.length}번 · 최고 ${Math.max(...logs.map((l) => l.progress))}/${logs[0].holdCount}`;
    case "tried_routes":
      return `${formatMonthDay(logs[0].loggedAt)} 첫 도전`;
    default:
      return `${formatMonthDay(logs[0].loggedAt)} 완등`;
  }
}

const routeInfo = (route: RouteInfo) => ({
  id: route.id,
  name: route.name,
  stampKey: route.stamp_key,
  info: `${WALL_TYPE_LABELS[route.wall_type as WallType] ?? route.wall_type} · ${gradeOf(route)}`,
});

function availableNote(type: ConditionType, logs: EvalLog[]): string {
  if (logs.length === 0) return "아직 도전 전";
  if (type === "persistent") return `${totalAttempts(logs)}번 도전 중`;
  return `최고 ${Math.max(...logs.map((l) => l.progress))}/${logs[0].holdCount}`;
}

/** 챌린지마다 인정된 코스를 최근 것부터, 못 받은 챌린지는 진행할 수 있는 코스까지 정리한다. */
export function challengeDetails({ states, evidence, routes, logs: allLogs }: Evaluation, claimedRouteIds: ReadonlySet<string>): Record<string, ChallengeDetail> {
  const byId = new Map(routes.map((r) => [r.id, r]));
  // 이미 받았거나 놀리는 챌린지는 코스를 권하지 않는다
  const suggestable = new Set(states.filter((s) => !s.achieved && s.kind === "praise").map((s) => s.id));
  const candidates = routes.map((r) => ({ id: r.id, wallType: r.wall_type, grade: gradeOf(r), archived: r.archived_at !== null }));
  return Object.fromEntries([...evidence].map(([id, { condition, logs }]) => {
    const { type } = condition;
    const grouped = new Map<string, EvalLog[]>();
    for (const log of [...logs].sort((a, b) => a.loggedAt.localeCompare(b.loggedAt) || a.createdAt.localeCompare(b.createdAt))) {
      grouped.set(log.routeId, [...(grouped.get(log.routeId) ?? []), log]);
    }
    const list = [...grouped].reverse().flatMap(([routeId, own]): ChallengeRoute[] => {
      const route = byId.get(routeId);
      if (!route) return [];
      const done = own.filter((l) => countsAsStamp(l.status));
      return [{
        ...routeInfo(route),
        note: note(type, own),
        tag: done.length === 0 ? null : done.some((l) => l.status !== "pending") ? "완등" : "인증 대기",
      }];
    });
    const ids = suggestable.has(id) ? availableRouteIds(condition, allLogs, candidates, claimedRouteIds) : null;
    const available = ids && ids.flatMap((routeId): ChallengeRoute[] => {
      const route = byId.get(routeId);
      return route ? [{ ...routeInfo(route), note: availableNote(type, allLogs.filter((l) => l.routeId === routeId)), tag: null }] : [];
    });
    return [id, { heading: HEADINGS[type], routes: list, available }];
  }));
}
