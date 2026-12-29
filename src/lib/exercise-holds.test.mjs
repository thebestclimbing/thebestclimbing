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

test("왕복 자동 계산: 전체 개수의 두 배마다 1회, 내려오면 0", () => {
  const from0 = (n) => nextRoundTrips(0, 0, n, 100);
  assert.deepEqual([101, 199, 200, 310, 399, 400].map(from0), [0, 0, 1, 1, 1, 2]);
  assert.equal(nextRoundTrips(1, 310, 100, 100), 0);
  assert.equal(nextRoundTrips(2, 50, 100, 100), 2);
});
