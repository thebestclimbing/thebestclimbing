/**
 * 스탬프 집계와 챌린지 판정. DB를 모르는 순수 함수만 둔다.
 * 원본은 언제나 운동일지이고, 스탬프는 따로 저장하지 않는다.
 */

/** repeat: 코스당 한 번만 인증하는 시즌(2026년까지)에 이미 인증받은 코스를 다시 완등한 기록. 따로 인증받지 않아도 완등으로 센다. */
export type LogStatus = "none" | "pending" | "approved" | "rejected" | "repeat";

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
export const countsAsStamp = (status: LogStatus) => status === "approved" || status === "pending" || status === "repeat";

/** 홀드(클립)를 끝까지 채웠는지 */
export const isFullClimb = (progress: number, total: number) => total > 0 && progress >= total;

/** certifiedAt: 같은 시즌에 이 코스를 처음 인증받은 기록의 운동일 */
export const repeatStatus = (status: LogStatus, full: boolean, loggedAt: string, certifiedAt: string | null | undefined): LogStatus =>
  status === "none" && full && certifiedAt && loggedAt >= certifiedAt ? "repeat" : status;

/** 한 회원의 기록에서 이미 인증받은 코스의 재완등을 찾아 표시한다. 완등마다 인증하는 시즌(stacked)은 건너뛴다. */
export function markRepeats<T extends { routeId: string; seasonId: string | null; loggedAt: string; status: LogStatus; stacked?: boolean }>(
  logs: T[],
  isFull: (log: T) => boolean
): T[] {
  const key = (l: T) => `${l.routeId}__${l.seasonId}`;
  const certified = new Map<string, string>();
  for (const l of logs) {
    if (l.status !== "approved" || !l.seasonId || l.stacked) continue;
    const prev = certified.get(key(l));
    if (!prev || l.loggedAt < prev) certified.set(key(l), l.loggedAt);
  }
  return logs.map((l) => ({ ...l, status: repeatStatus(l.status, isFull(l), l.loggedAt, certified.get(key(l))) }));
}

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

/** 조건을 만족하며 끊기지 않고 가장 길게 이어진 기록들 */
function longestStreak(logs: EvalLog[], key: (log: EvalLog) => string | null): EvalLog[] {
  let best: EvalLog[] = [];
  let run: EvalLog[] = [];
  let prev: string | null = null;
  for (const log of chronological(logs)) {
    const k = key(log);
    run = k === null ? [] : k === prev ? [...run, log] : [log];
    prev = k;
    if (run.length > best.length) best = run;
  }
  return best;
}

export const totalAttempts = (logs: EvalLog[]) => logs.reduce((sum, l) => sum + Math.max(1, l.attempts), 0);

/** 첫 완등까지 가장 많이 도전한 코스의 기록들 (완등한 기록까지) */
function hardestWonLogs(logs: EvalLog[]): EvalLog[] {
  const tries = new Map<string, EvalLog[]>();
  const done = new Set<string>();
  let best: EvalLog[] = [];
  for (const log of chronological(logs)) {
    if (done.has(log.routeId)) continue;
    const list = [...(tries.get(log.routeId) ?? []), log];
    tries.set(log.routeId, list);
    // 재완등은 언제나 인증받은 완등 뒤의 일이므로 첫 완등으로 보지 않는다
    if (countsAsStamp(log.status) && log.status !== "repeat") {
      done.add(log.routeId);
      if (totalAttempts(list) > totalAttempts(best)) best = list;
    }
  }
  return best;
}

/** 챌린지 판정의 근거가 된 기록. 출석처럼 코스와 상관없는 조건은 비어 있다. */
export function challengeLogs(condition: ChallengeCondition, ctx: EvalContext): EvalLog[] {
  const completed = () => ctx.logs.filter((l) => countsAsStamp(l.status));
  switch (condition.type) {
    case "routes_all":
      return completed().filter((l) => condition.routeIds.includes(l.routeId));
    case "completed_routes":
      return completed().filter(
        (l) => inGradeRange(l.grade, condition) && (!condition.wallTypes?.length || condition.wallTypes.includes(l.wallType))
      );
    case "same_route_streak":
      return longestStreak(ctx.logs, (l) => (inGradeRange(l.grade, condition) ? l.routeId : null));
    case "wall_streak":
      return longestStreak(ctx.logs, (l) => (condition.wallTypes.includes(l.wallType) ? "match" : null));
    case "persistent": {
      const won = hardestWonLogs(ctx.logs);
      if (totalAttempts(won) >= condition.attempts) return won;
      // 아직 못 받았으면 앞으로 채울 수 있는, 완등 전 코스의 도전을 근거로 삼는다
      const done = collectStamps(ctx.logs);
      return ctx.logs.filter((l) => !done.has(l.routeId));
    }
    case "tried_routes":
      return ctx.logs;
    case "near_miss":
      return ctx.logs.filter((l) => {
        const left = l.holdCount - l.progress;
        return l.progress > 0 && left > 0 && left <= condition.remaining;
      });
    case "first_ascent":
      return completed().filter((l) => ctx.firstAscentRouteIds.includes(l.routeId));
    case "attendance_month":
      return [];
  }
}

export type CandidateRoute = { id: string; wallType: string; grade: string; archived: boolean };

/**
 * 아직 못 받은 챌린지를 채울 수 있는 코스. 쉬운 코스부터, 끈기 챌린지는 많이 도전한 코스부터.
 * 코스와 상관없거나 일부러 권하지 않는 조건은 null.
 * claimedRouteIds: 누구든 이미 완등한 코스 (첫 완등 챌린지에만 쓴다)
 */
export function availableRouteIds(
  condition: ChallengeCondition,
  logs: EvalLog[],
  routes: CandidateRoute[],
  claimedRouteIds: ReadonlySet<string>
): string[] | null {
  const byRoute = new Map<string, EvalLog[]>();
  for (const log of logs) byRoute.set(log.routeId, [...(byRoute.get(log.routeId) ?? []), log]);
  const done = collectStamps(logs);
  const tries = (r: CandidateRoute) => totalAttempts(byRoute.get(r.id) ?? []);
  const open = routes.filter((r) => !r.archived).sort((a, b) => gradeRank(a.grade) - gradeRank(b.grade));
  const pick = (match: (r: CandidateRoute) => boolean) => open.filter(match).map((r) => r.id);
  switch (condition.type) {
    case "routes_all":
      return pick((r) => !done.has(r.id) && condition.routeIds.includes(r.id));
    case "completed_routes":
      return pick((r) => !done.has(r.id) && inGradeRange(r.grade, condition) && (!condition.wallTypes?.length || condition.wallTypes.includes(r.wallType)));
    case "tried_routes":
      return pick((r) => !byRoute.has(r.id));
    case "persistent":
      return open.filter((r) => !done.has(r.id)).sort((a, b) => tries(b) - tries(a)).map((r) => r.id);
    case "first_ascent":
      return pick((r) => !claimedRouteIds.has(r.id));
    case "same_route_streak":
    case "wall_streak":
    case "near_miss":
    case "attendance_month":
      return null;
  }
}

export function evaluateCondition(condition: ChallengeCondition, ctx: EvalContext): Progress {
  const result = (current: number, target: number, reached = current): Progress => {
    const goal = Math.max(1, target);
    return { current: Math.min(current, goal), target: goal, achieved: reached >= goal };
  };
  const logs = challengeLogs(condition, ctx);
  const distinctRoutes = () => new Set(logs.map((l) => l.routeId)).size;

  switch (condition.type) {
    case "routes_all":
      return result(distinctRoutes(), new Set(condition.routeIds).size);
    case "completed_routes":
    case "tried_routes":
      return result(distinctRoutes(), condition.count);
    case "same_route_streak":
    case "wall_streak":
    case "near_miss":
      return result(logs.length, condition.count);
    case "persistent": {
      const won = totalAttempts(hardestWonLogs(ctx.logs));
      if (won >= condition.attempts) return result(won, condition.attempts);
      const tries = new Map<string, number>();
      for (const l of logs) tries.set(l.routeId, (tries.get(l.routeId) ?? 0) + totalAttempts([l]));
      // 완등해야 받으므로 아무리 많이 도전해도 마지막 한 칸은 남겨 둔다
      return result(Math.min(Math.max(0, ...tries.values()), condition.attempts - 1), condition.attempts, won);
    }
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

/**
 * 점수 칭호: 현재 시즌 센터랭크 점수로 정해진다.
 * min은 코스당 한 번만 점수를 주던 시즌(2026년까지), stackedMin은 완등마다 쌓는 시즌의 기준
 */
export const SCORE_TITLES = [
  { tier: 0, title: "몸 푸는 중", min: 0, stackedMin: 0 },
  { tier: 1, title: "초크 묻힌 자", min: 1, stackedMin: 1 },
  { tier: 2, title: "벽이랑 친구", min: 30, stackedMin: 300 },
  { tier: 3, title: "인간 껌딱지", min: 100, stackedMin: 1500 },
  { tier: 4, title: "벽의 지배자", min: 200, stackedMin: 5000 },
] as const;

const titleMin = (tier: number, stacked: boolean): number => SCORE_TITLES[tier][stacked ? "stackedMin" : "min"];

export function scoreTier(point: number, stacked: boolean): number {
  return SCORE_TITLES.reduce((tier, t) => (point >= titleMin(t.tier, stacked) ? t.tier : tier), 0);
}

/** 화면에 보여줄 점수 범위. 예: "300~1,499점" */
export function scoreRange(tier: number, stacked: boolean): string {
  const min = titleMin(tier, stacked);
  if (tier === SCORE_TITLES.length - 1) return `${min.toLocaleString("ko-KR")}점 이상`;
  const max = titleMin(tier + 1, stacked) - 1;
  return max === min ? `${min}점` : `${min.toLocaleString("ko-KR")}~${max.toLocaleString("ko-KR")}점`;
}
