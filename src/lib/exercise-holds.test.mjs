// 실행: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { effectiveProgressCount, roundTripsOf } from "./exercise-holds.ts";

test("합계: 전체 개수 이하만 왕복을 곱한다", () => {
  assert.equal(effectiveProgressCount(100, 3, 100), 300);
  assert.equal(effectiveProgressCount(40, 2, 100), 80);
  assert.equal(effectiveProgressCount(100, 0, 100), 100);
  assert.equal(effectiveProgressCount(310, 3, 100), 310);
});

test("왕복 횟수: 전체 개수의 두 배마다 1회", () => {
  assert.deepEqual([0, 100, 101, 199, 200, 310, 399, 400].map((n) => roundTripsOf(n, 100)), [0, 0, 0, 0, 1, 1, 1, 2]);
  assert.equal(roundTripsOf(10, 0), 0);
});
