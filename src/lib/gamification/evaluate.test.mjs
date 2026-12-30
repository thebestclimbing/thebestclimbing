// 실행: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { availableRouteIds, challengeLogs, collectStamps, evaluateCondition, gradeRank, isFullClimb, logStatus, markRepeats, parseCondition, scoreRange, scoreTier } from "./evaluate.ts";

let seq = 0;
const log = (o = {}) => {
  seq += 1;
  return {
    id: `l${seq}`, routeId: "r1", wallType: "vertical", grade: "10a", holdCount: 50, progress: 50, attempts: 1,
    status: "approved", loggedAt: "2026-12-01", createdAt: `2026-12-01T00:00:${String(seq).padStart(4, "0")}`, ...o,
  };
};
const ctx = (logs, o = {}) => ({ logs, attendanceDates: [], firstAscentRouteIds: [], today: "2026-12-28", ...o });
const run = (condition, logs, o) => evaluateCondition(condition, ctx(logs, o));

test("상태: 승인 > 대기 > 반려 > 없음", () => {
  assert.equal(logStatus({ is_completed: true, completion_requested: true }), "approved");
  assert.equal(logStatus({ is_completed: false, completion_requested: true, rejected_at: "x" }), "pending");
  assert.equal(logStatus({ is_completed: false, completion_requested: false, rejected_at: "x" }), "rejected");
  assert.equal(logStatus({ is_completed: false }), "none");
});

test("스탬프는 대기+승인만 세고 반려분은 빠진다", () => {
  const s = collectStamps([log(), log({ status: "pending", loggedAt: "2026-12-05" }), log({ status: "rejected" }), log({ status: "none" })]).get("r1");
  assert.deepEqual(s, { routeId: "r1", count: 2, pending: 1, lastAt: "2026-12-05" });
});

test("완등 판정: 홀드 수가 0인 코스는 완등이 아니다", () => {
  assert.equal(isFullClimb(50, 50), true);
  assert.equal(isFullClimb(49, 50), false);
  assert.equal(isFullClimb(0, 0), false);
});

test("재완등: 같은 시즌에 인증받은 날부터의 완등만 인증 없이 센다", () => {
  const mark = (logs) => markRepeats(logs, (l) => isFullClimb(l.progress, l.holdCount)).map((l) => l.status);
  const cert = log({ seasonId: "s1", loggedAt: "2026-12-05" });
  const none = (o) => log({ seasonId: "s1", status: "none", loggedAt: "2026-12-10", ...o });
  assert.deepEqual(
    mark([cert, none({}), none({ progress: 200 }), none({ progress: 49 }), none({ loggedAt: "2026-12-01" }), none({ seasonId: "s2" }), none({ routeId: "r2" }), none({ status: "rejected" })]),
    ["approved", "repeat", "repeat", "none", "none", "none", "none", "rejected"]
  );
  assert.deepEqual(mark([log({ seasonId: null }), none({ seasonId: null })]), ["approved", "none"]);
  assert.equal(collectStamps(markRepeats([cert, none({})], () => true)).get("r1").count, 2);
});

test("재완등은 끈기 챌린지의 첫 완등으로 보지 않는다", () => {
  const logs = [log({ status: "repeat", attempts: 1 }), log({ status: "approved", attempts: 9 })];
  assert.equal(run({ type: "persistent", attempts: 10 }, logs).achieved, true);
});

test("난이도 순서", () => {
  const g = ["5.9a", "5.9d", "10a", "10d", "11a", "13d"].map(gradeRank);
  assert.deepEqual(g, [...g].sort((a, b) => a - b));
});

test("정한 코스 모두 완등", () => {
  const c = { type: "routes_all", routeIds: ["a", "b"] };
  assert.deepEqual(run(c, [log({ routeId: "a" }), log({ routeId: "a" })]), { current: 1, target: 2, achieved: false });
  assert.equal(run(c, [log({ routeId: "a" }), log({ routeId: "b", status: "pending" })]).achieved, true);
  assert.equal(run(c, [log({ routeId: "a" }), log({ routeId: "b", status: "rejected" })]).achieved, false);
  assert.equal(run({ type: "routes_all", routeIds: [] }, []).achieved, false);
});

test("코스 N개 완등: 난이도와 벽 조건", () => {
  const logs = [log({ routeId: "a", grade: "10d" }), log({ routeId: "b", grade: "11a", wallType: "overhang" }), log({ routeId: "c", grade: "12a", wallType: "extreme_overhang" })];
  assert.equal(run({ type: "completed_routes", count: 2, gradeMin: "11a" }, logs).achieved, true);
  assert.equal(run({ type: "completed_routes", count: 3, gradeMin: "11a" }, logs).achieved, false);
  assert.equal(run({ type: "completed_routes", count: 1, gradeMin: "10a", gradeMax: "10a" }, logs).achieved, false);
  assert.equal(run({ type: "completed_routes", count: 2, wallTypes: ["overhang", "extreme_overhang"] }, logs).achieved, true);
});

test("같은 코스 연속: 다른 코스가 끼면 끊긴다", () => {
  const c = { type: "same_route_streak", count: 3, gradeMin: "10a", gradeMax: "10a" };
  assert.equal(run(c, [log(), log(), log({ routeId: "r2" }), log()]).achieved, false);
  assert.equal(run(c, [log({ routeId: "r2" }), log(), log({ status: "none" }), log()]).achieved, true);
  assert.equal(run(c, [log({ grade: "11a" }), log({ grade: "11a" }), log({ grade: "11a" })]).achieved, false);
});

test("벽 연속: 입력 순서가 아니라 운동일 순서로 센다", () => {
  const c = { type: "wall_streak", count: 3, wallTypes: ["vertical"] };
  const logs = [log({ loggedAt: "2026-12-04" }), log({ loggedAt: "2026-12-01" }), log({ loggedAt: "2026-12-03", wallType: "overhang" }), log({ loggedAt: "2026-12-02" })];
  assert.equal(run(c, logs).current, 2);
});

test("도전 끝 완등: 첫 완등까지만 합산하고 미완등은 인정하지 않는다", () => {
  const c = { type: "persistent", attempts: 7 };
  const tries = [log({ status: "none", attempts: 3 }), log({ status: "none", attempts: 3 })];
  assert.equal(run(c, tries).achieved, false);
  assert.equal(run(c, [...tries, log({ attempts: 1 })]).achieved, true);
  assert.equal(run(c, [log({ attempts: 1 }), log({ attempts: 9 })]).achieved, false);
});

test("아깝게 실패: 남은 홀드 1~N개만 센다", () => {
  const c = { type: "near_miss", remaining: 3, count: 2 };
  assert.equal(run(c, [log({ progress: 47, status: "none" }), log({ progress: 50 }), log({ progress: 46, status: "none" })]).current, 1);
  assert.equal(run(c, [log({ progress: 47, status: "none" }), log({ progress: 49, status: "none" })]).achieved, true);
  assert.equal(run(c, [log({ holdCount: 2, progress: 0, status: "none" })]).current, 0);
});

test("한 달 출석: 지난달 달성도 인정하고 진행도는 이번 달로 보여준다", () => {
  const c = { type: "attendance_month", count: 3 };
  assert.deepEqual(run(c, [], { attendanceDates: ["2026-11-30", "2026-11-29", "2026-12-01"] }), { current: 1, target: 3, achieved: false });
  assert.equal(run(c, [], { attendanceDates: ["2026-11-01", "2026-11-02", "2026-11-03"] }).achieved, true);
  assert.equal(run(c, [], { attendanceDates: ["2026-12-01", "2026-12-01", "2026-12-01"] }).achieved, false);
});

test("도전 코스 수, 첫 완등", () => {
  assert.equal(run({ type: "tried_routes", count: 2 }, [log({ status: "none" }), log({ routeId: "z", status: "none" })]).achieved, true);
  assert.equal(run({ type: "first_ascent", count: 1 }, [], { firstAscentRouteIds: ["a"] }).achieved, true);
});

test("관리자 입력 검증", () => {
  assert.deepEqual(parseCondition({ type: "completed_routes", count: "3", gradeMin: "11a", gradeMax: "", extra: 1 }), { type: "completed_routes", count: 3, gradeMin: "11a" });
  for (const bad of [null, {}, { type: "x" }, { type: "routes_all", routeIds: [] }, { type: "tried_routes", count: 0 }, { type: "completed_routes", count: 1, gradeMin: "99z" },
    { type: "completed_routes", count: 1, gradeMin: "12a", gradeMax: "10a" }, { type: "wall_streak", count: 3 }, { type: "attendance_month", count: 40 }]) {
    assert.throws(() => parseCondition(bad));
  }
});

test("점수 칭호 경계값", () => {
  assert.deepEqual([0, 1, 29, 30, 99, 100, 199, 200].map((p) => scoreTier(p, false)), [0, 1, 1, 2, 2, 3, 3, 4]);
  assert.deepEqual([0, 1, 299, 300, 1499, 1500, 4999, 5000].map((p) => scoreTier(p, true)), [0, 1, 1, 2, 2, 3, 3, 4]);
  assert.deepEqual([0, 1, 2, 3, 4].map((t) => scoreRange(t, false)), ["0점", "1~29점", "30~99점", "100~199점", "200점 이상"]);
  assert.deepEqual([0, 1, 2, 3, 4].map((t) => scoreRange(t, true)), ["0점", "1~299점", "300~1,499점", "1,500~4,999점", "5,000점 이상"]);
});

test("판정 근거: 조건에 맞는 기록만 돌려준다", () => {
  const ids = (c, logs, o) => challengeLogs(c, ctx(logs, o)).map((l) => l.routeId);
  const logs = [
    log({ routeId: "a", wallType: "overhang" }), log({ routeId: "b", status: "rejected", wallType: "overhang" }),
    log({ routeId: "c", status: "pending", wallType: "overhang" }), log({ routeId: "d" }),
  ];
  assert.deepEqual(ids({ type: "completed_routes", count: 1, wallTypes: ["overhang"] }, logs), ["a", "c"]);
  assert.deepEqual(ids({ type: "wall_streak", count: 1, wallTypes: ["overhang"] }, logs), ["a", "b", "c"]);
  assert.deepEqual(ids({ type: "first_ascent", count: 1 }, logs, { firstAscentRouteIds: ["d"] }), ["d"]);
  assert.deepEqual(ids({ type: "persistent", attempts: 3 }, [log({ routeId: "a" }), log({ routeId: "b", status: "none", attempts: 2 }), log({ routeId: "b" }), log({ routeId: "b" })]), ["b", "b"]);
  assert.deepEqual(ids({ type: "attendance_month", count: 1 }, logs), []);
});

test("진행할 수 있는 코스: 조건에 맞고 보관되지 않은 남은 코스만 쉬운 순서로", () => {
  const route = (id, grade, o = {}) => ({ id, grade, wallType: "vertical", archived: false, ...o });
  const routes = [route("r3", "11b"), route("r1", "10a"), route("r2", "11a", { wallType: "overhang" }), route("r4", "10b"), route("old", "10a", { archived: true })];
  const logs = [log(), log({ routeId: "r3", status: "none", progress: 20, attempts: 2 }), log({ routeId: "r4", status: "rejected", attempts: 4 })];
  const pick = (condition, claimed = []) => availableRouteIds(condition, logs, routes, new Set(claimed));
  assert.deepEqual(pick({ type: "routes_all", routeIds: ["r1", "r3", "old"] }), ["r3"]);
  assert.deepEqual(pick({ type: "completed_routes", count: 3 }), ["r4", "r2", "r3"]);
  assert.deepEqual(pick({ type: "completed_routes", count: 3, gradeMin: "11a" }), ["r2", "r3"]);
  assert.deepEqual(pick({ type: "completed_routes", count: 3, wallTypes: ["overhang"] }), ["r2"]);
  assert.deepEqual(pick({ type: "tried_routes", count: 10 }), ["r2"]);
  assert.deepEqual(pick({ type: "persistent", attempts: 7 }), ["r4", "r3", "r2"]);
  assert.deepEqual(pick({ type: "first_ascent", count: 1 }, ["r1", "r4"]), ["r2", "r3"]);
  assert.equal(pick({ type: "near_miss", remaining: 3, count: 3 }), null);
  assert.equal(pick({ type: "attendance_month", count: 12 }), null);
});

test("끈기 진행도: 못 받았으면 완등 전 코스의 최다 도전 수, 완등 전에는 한 칸을 남긴다", () => {
  const c = { type: "persistent", attempts: 7 };
  const fail = (attempts, o = {}) => log({ routeId: "r2", status: "none", progress: 10, attempts, ...o });
  assert.deepEqual(run(c, [fail(2), fail(4), fail(3, { routeId: "r3" })]), { current: 6, target: 7, achieved: false });
  assert.deepEqual(run(c, [fail(20)]), { current: 6, target: 7, achieved: false });
  // 이미 쉽게 완등한 코스로는 더 채울 수 없다
  assert.deepEqual(run(c, [log()]), { current: 0, target: 7, achieved: false });
  assert.deepEqual(run(c, [fail(6), log({ routeId: "r2" })]), { current: 7, target: 7, achieved: true });
  assert.deepEqual(challengeLogs(c, ctx([log(), fail(2)])).map((l) => l.routeId), ["r2"]);
});
