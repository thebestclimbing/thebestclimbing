import { formatMonthDay } from "@/lib/date";
import { countsAsStamp, totalAttempts, type ConditionType, type EvalLog } from "@/lib/gamification/evaluate";
import { gradeOf, type Evaluation } from "@/lib/gamification/server";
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

/** heading이 null이면 코스와 상관없이 받은 챌린지 */
export type ChallengeDetail = { heading: string | null; routes: ChallengeRoute[] };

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
      return `${totalAttempts(logs)}번 도전 끝에 완등`;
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

/** 받은 챌린지마다 근거가 된 코스를 최근 것부터 정리한다. */
export function challengeDetails({ evidence, routes }: Evaluation): Record<string, ChallengeDetail> {
  const byId = new Map(routes.map((r) => [r.id, r]));
  return Object.fromEntries([...evidence].map(([id, { type, logs }]) => {
    const grouped = new Map<string, EvalLog[]>();
    for (const log of [...logs].sort((a, b) => a.loggedAt.localeCompare(b.loggedAt) || a.createdAt.localeCompare(b.createdAt))) {
      grouped.set(log.routeId, [...(grouped.get(log.routeId) ?? []), log]);
    }
    const list = [...grouped].reverse().flatMap(([routeId, own]): ChallengeRoute[] => {
      const route = byId.get(routeId);
      if (!route) return [];
      const done = own.filter((l) => countsAsStamp(l.status));
      return [{
        id: routeId,
        name: route.name,
        stampKey: route.stamp_key,
        info: `${WALL_TYPE_LABELS[route.wall_type as WallType] ?? route.wall_type} · ${gradeOf(route)}`,
        note: note(type, own),
        tag: done.length === 0 ? null : done.some((l) => l.status === "approved") ? "완등" : "인증 대기",
      }];
    });
    return [id, { heading: HEADINGS[type], routes: list }];
  }));
}
