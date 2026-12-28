/**
 * 스탬프 집계와 챌린지 판정. DB를 모르는 순수 함수만 둔다.
 * 원본은 언제나 운동일지이고, 스탬프는 따로 저장하지 않는다.
 */

export type LogStatus = "none" | "pending" | "approved" | "rejected";

export type EvalLog = {
  id: string;
  routeId: string;
  wallType: string;
  /** 예: "10a" */
  grade: string;
  holdCount: number;
  progress: number;
  attempts: number;
  status: LogStatus;
  loggedAt: string;
  createdAt: string;
};

export type EvalContext = {
  logs: EvalLog[];
  /** 출석일 YYYY-MM-DD */
  attendanceDates: string[];
  /** 전체 회원 중 내가 가장 먼저 완등한 코스 */
  firstAscentRouteIds: string[];
  /** 오늘 YYYY-MM-DD (이번 달 진행도 표시용) */
  today: string;
};

type GradeRange = { gradeMin?: string; gradeMax?: string };

export type ChallengeCondition =
  | { type: "routes_all"; routeIds: string[] }
  | ({ type: "completed_routes"; count: number; wallTypes?: string[] } & GradeRange)
  | ({ type: "same_route_streak"; count: number } & GradeRange)
  | { type: "wall_streak"; count: number; wallTypes: string[] }
  | { type: "persistent"; attempts: number }
  | { type: "tried_routes"; count: number }
  | { type: "near_miss"; remaining: number; count: number }
  | { type: "first_ascent"; count: number }
  | { type: "attendance_month"; count: number };

export type ConditionType = ChallengeCondition["type"];

export type Progress = { current: number; target: number; achieved: boolean };

export type Stamp = {
  routeId: string;
  count: number;
  /** 아직 인증을 기다리는 완등 수 (count에 포함) */
  pending: number;
  lastAt: string;
};

export function logStatus(row: {
  is_completed: boolean;
  completion_requested?: boolean | null;
  rejected_at?: string | null;
}): LogStatus {
  if (row.is_completed) return "approved";
  if (row.completion_requested) return "pending";
  return row.rejected_at ? "rejected" : "none";
}

/** 대기 중인 완등도 스탬프로 인정하고, 반려되면 빠진다. */
export const countsAsStamp = (status: LogStatus) => status === "approved" || status === "pending";

/** 홀드(클립)를 끝까지 채웠는지 */
export const isFullClimb = (progress: number, total: number) => total > 0 && progress >= total;

/** "5.9a" < "10a" < "10d" < "11a" */
export function gradeRank(grade: string): number {
  const m = /^(5\.9|\d+)([a-d])$/.exec(grade);
  if (!m) return -1;
  const value = m[1] === "5.9" ? 9 : Number(m[1]);
  return value * 4 + "abcd".indexOf(m[2]);
}

function inGradeRange(grade: string, { gradeMin, gradeMax }: GradeRange): boolean {
  const rank = gradeRank(grade);
  if (gradeMin && rank < gradeRank(gradeMin)) return false;
  if (gradeMax && rank > gradeRank(gradeMax)) return false;
  return true;
}

function chronological(logs: EvalLog[]): EvalLog[] {
  return [...logs].sort(
    (a, b) => a.loggedAt.localeCompare(b.loggedAt) || a.createdAt.localeCompare(b.createdAt)
  );
}

export function collectStamps(logs: EvalLog[]): Map<string, Stamp> {
  const stamps = new Map<string, Stamp>();
  for (const log of logs) {
    if (!countsAsStamp(log.status)) continue;
    const prev = stamps.get(log.routeId);
    const pending = log.status === "pending" ? 1 : 0;
    stamps.set(log.routeId, {
      routeId: log.routeId,
      count: (prev?.count ?? 0) + 1,
      pending: (prev?.pending ?? 0) + pending,
      lastAt: prev && prev.lastAt > log.loggedAt ? prev.lastAt : log.loggedAt,
    });
  }
  return stamps;
}

/** 조건을 만족하는 기록이 끊기지 않고 이어진 최대 길이 */
function longestStreak(logs: EvalLog[], key: (log: EvalLog) => string | null): number {
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const log of chronological(logs)) {
    const k = key(log);
    run = k === null ? 0 : k === prev ? run + 1 : 1;
    prev = k;
    best = Math.max(best, run);
  }
  return best;
}

/** 코스별 첫 완등까지 쌓인 도전 횟수 중 최댓값 */
function mostAttemptsBeforeCompletion(logs: EvalLog[]): number {
  const attempts = new Map<string, number>();
  const done = new Set<string>();
  let best = 0;
  for (const log of chronological(logs)) {
    if (done.has(log.routeId)) continue;
    const sum = (attempts.get(log.routeId) ?? 0) + Math.max(1, log.attempts);
    attempts.set(log.routeId, sum);
    if (countsAsStamp(log.status)) {
      done.add(log.routeId);
      best = Math.max(best, sum);
    }
  }
  return best;
}

export function evaluateCondition(condition: ChallengeCondition, ctx: EvalContext): Progress {
  const result = (current: number, target: number, reached = current): Progress => {
    const goal = Math.max(1, target);
    return { current: Math.min(current, goal), target: goal, achieved: reached >= goal };
  };
  const completed = () => ctx.logs.filter((l) => countsAsStamp(l.status));
  const distinctRoutes = (logs: EvalLog[]) => new Set(logs.map((l) => l.routeId)).size;

  switch (condition.type) {
    case "routes_all": {
      const targets = new Set(condition.routeIds);
      return result(distinctRoutes(completed().filter((l) => targets.has(l.routeId))), targets.size);
    }
    case "completed_routes":
      return result(
        distinctRoutes(
          completed().filter(
            (l) =>
              inGradeRange(l.grade, condition) &&
              (!condition.wallTypes?.length || condition.wallTypes.includes(l.wallType))
          )
        ),
        condition.count
      );
    case "same_route_streak":
      return result(
        longestStreak(ctx.logs, (l) => (inGradeRange(l.grade, condition) ? l.routeId : null)),
        condition.count
      );
    case "wall_streak":
      return result(
        longestStreak(ctx.logs, (l) => (condition.wallTypes.includes(l.wallType) ? "match" : null)),
        condition.count
      );
    case "persistent":
      return result(mostAttemptsBeforeCompletion(ctx.logs), condition.attempts);
    case "tried_routes":
      return result(distinctRoutes(ctx.logs), condition.count);
    case "near_miss":
      return result(
        ctx.logs.filter((l) => {
          const left = l.holdCount - l.progress;
          return l.progress > 0 && left > 0 && left <= condition.remaining;
        }).length,
        condition.count
      );
    case "first_ascent":
      return result(ctx.firstAscentRouteIds.length, condition.count);
    case "attendance_month": {
      const byMonth = new Map<string, number>();
      for (const date of new Set(ctx.attendanceDates)) {
        const month = date.slice(0, 7);
        byMonth.set(month, (byMonth.get(month) ?? 0) + 1);
      }
      const best = Math.max(0, ...byMonth.values());
      const reached = best >= condition.count;
      // 진행도는 이번 달 기준, 달성 여부는 지난 달까지 포함한 최고 기록 기준
      return result(reached ? best : byMonth.get(ctx.today.slice(0, 7)) ?? 0, condition.count, best);
    }
  }
}

export const CONDITION_LABELS: Record<ConditionType, string> = {
  routes_all: "정한 코스 모두 완등",
  completed_routes: "서로 다른 코스 N개 완등 (난이도·벽 지정 가능)",
  tried_routes: "서로 다른 코스 N개 도전",
  persistent: "N번 이상 도전 끝에 완등",
  same_route_streak: "같은 코스 연속 N번",
  wall_streak: "같은 벽만 연속 N번",
  near_miss: "홀드 조금 남기고 실패 N번",
  first_ascent: "코스 첫 완등자 되기",
  attendance_month: "한 달에 N번 출석",
};

const GRADE = /^(5\.9|1[0-3])[a-d]$/;

/** 관리자 입력(신뢰할 수 없는 값)을 검증해 조건으로 바꾼다. 잘못되면 문구를 던진다. */
export function parseCondition(input: unknown): ChallengeCondition {
  const raw = (input ?? {}) as Record<string, unknown>;
  const int = (key: string, label: string) => {
    const n = Number(raw[key]);
    if (!Number.isInteger(n) || n < 1 || n > 1000) throw new Error(`${label}은(는) 1~1000 사이로 입력해 주세요.`);
    return n;
  };
  const strings = (key: string) =>
    Array.isArray(raw[key]) ? [...new Set(raw[key].filter((v): v is string => typeof v === "string" && v !== ""))] : [];
  const grades = (): GradeRange => {
    const out: GradeRange = {};
    for (const key of ["gradeMin", "gradeMax"] as const) {
      const v = raw[key];
      if (!v) continue;
      if (typeof v !== "string" || !GRADE.test(v)) throw new Error("난이도가 올바르지 않습니다.");
      out[key] = v;
    }
    if (out.gradeMin && out.gradeMax && gradeRank(out.gradeMin) > gradeRank(out.gradeMax)) {
      throw new Error("최소 난이도가 최대 난이도보다 높습니다.");
    }
    return out;
  };

  switch (raw.type) {
    case "routes_all": {
      const routeIds = strings("routeIds");
      if (routeIds.length === 0) throw new Error("코스를 하나 이상 골라 주세요.");
      return { type: "routes_all", routeIds };
    }
    case "completed_routes": {
      const wallTypes = strings("wallTypes");
      return { type: raw.type, count: int("count", "개수"), ...grades(), ...(wallTypes.length ? { wallTypes } : {}) };
    }
    case "same_route_streak":
      return { type: raw.type, count: int("count", "횟수"), ...grades() };
    case "wall_streak": {
      const wallTypes = strings("wallTypes");
      if (wallTypes.length === 0) throw new Error("벽을 하나 이상 골라 주세요.");
      return { type: raw.type, count: int("count", "횟수"), wallTypes };
    }
    case "persistent":
      return { type: raw.type, attempts: int("attempts", "도전 횟수") };
    case "near_miss":
      return { type: raw.type, remaining: int("remaining", "남은 홀드"), count: int("count", "횟수") };
    case "attendance_month": {
      const count = int("count", "출석 횟수");
      if (count > 31) throw new Error("한 달 출석은 31번까지 입력할 수 있습니다.");
      return { type: raw.type, count };
    }
    case "tried_routes":
    case "first_ascent":
      return { type: raw.type, count: int("count", "개수") };
    default:
      throw new Error("조건 유형을 골라 주세요.");
  }
}

/** 점수 칭호: 현재 시즌 센터랭크 점수로 정해진다. */
export const SCORE_TITLES = [
  { tier: 0, title: "몸 푸는 중", min: 0, range: "0점" },
  { tier: 1, title: "초크 묻힌 자", min: 1, range: "1~29점" },
  { tier: 2, title: "벽이랑 친구", min: 30, range: "30~99점" },
  { tier: 3, title: "인간 껌딱지", min: 100, range: "100~199점" },
  { tier: 4, title: "벽의 지배자", min: 200, range: "200점 이상" },
] as const;

export function scoreTier(point: number): number {
  return SCORE_TITLES.reduce((tier, t) => (point >= t.min ? t.tier : tier), 0);
}
