// 실행: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { climbPoint, formulaPoint, scoreByRoute, totalScore } from "./season-score.ts";

const formula = { base: { "5.9": 50, 10: 100, 11: 200, 12: 300, 13: 400 }, weight: { a: 0, b: 10, c: 20, d: 30 } };

test("코스 점수: 홀드 수 + 기본점수 + 홀드 수의 가중치%", () => {
  assert.equal(formulaPoint(formula, "10", "d", 100), 230);
  assert.equal(formulaPoint(formula, "10", "a", 36), 136);
  assert.equal(formulaPoint(formula, "12", "c", 50), 360);
  assert.equal(formulaPoint({ base: { 10: 0 }, weight: { b: 10 } }, "10", "b", 45), 50);
});

test("받는 점수: 쌓는 시즌은 왕복 횟수 + 1배", () => {
  assert.deepEqual([0, 1, 2].map((n) => climbPoint(230, n, true)), [230, 460, 690]);
  assert.equal(climbPoint(20, 3, false), 20);
});

test("시즌 점수: 쌓는 시즌은 모두 더하고, 예전 시즌은 코스당 한 번", () => {
  const climbs = [{ routeId: "a", roundTrips: 1 }, { routeId: "a", roundTrips: 0 }, { routeId: "b", roundTrips: 0 }, { routeId: "없음", roundTrips: 2 }];
  const points = new Map([["a", 100], ["b", 30]]);
  assert.equal(totalScore(scoreByRoute(climbs, points, true)), 330);
  assert.equal(totalScore(scoreByRoute(climbs, points, false)), 130);
});
