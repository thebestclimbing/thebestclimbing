// 실행: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { effectiveProgressCount, nextRoundTrips } from "./exercise-holds.ts";

test("합계: 전체 개수 이하만 왕복을 곱한다", () => {
  assert.equal(effectiveProgressCount(100, 3, 100), 300);
  assert.equal(effectiveProgressCount(40, 2, 100), 80);
  assert.equal(effectiveProgressCount(100, 0, 100), 100);
  assert.equal(effectiveProgressCount(310, 3, 100), 310);
});

test("왕복 자동 계산: 전체 개수를 넘으면 나눈 몫, 내려오면 0", () => {
  assert.equal(nextRoundTrips(0, 0, 310, 100), 3);
  assert.equal(nextRoundTrips(0, 100, 101, 100), 1);
  assert.equal(nextRoundTrips(1, 199, 200, 100), 2);
  assert.equal(nextRoundTrips(3, 310, 100, 100), 0);
  assert.equal(nextRoundTrips(2, 50, 100, 100), 2);
});
