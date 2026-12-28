import assert from "node:assert/strict";
import test from "node:test";
import { rankBy } from "./rank-order.ts";

const rows = [
  { id: "a", point: 5, count: 3 },
  { id: "b", point: 9, count: 1 },
  { id: "c", point: 5, count: 4 },
  { id: "d", point: 0, count: 1 },
];
const brief = (list) => list.map((r) => `${r.rank}${r.id}`);

test("점수순: 동점은 공동 순위, 다음 순위는 건너뛴다", () => {
  assert.deepEqual(brief(rankBy(rows, "point")), ["1b", "2c", "2a", "4d"]);
});

test("완등순으로도 매긴다", () => {
  assert.deepEqual(brief(rankBy(rows, "count")), ["1c", "2a", "3b", "3d"]);
});

test("원래 배열은 바꾸지 않는다", () => {
  rankBy(rows, "point");
  assert.equal(rows[0].id, "a");
});
