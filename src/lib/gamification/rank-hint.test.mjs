import test from "node:test";
import assert from "node:assert/strict";
import { rankHint } from "./rank-hint.ts";

test("한 코스로 바로 위 순위와 동점이 된다", () => {
  assert.deepEqual(rankHint(5, [20, 12, 0], [{ name: "껌", point: 12 }, { name: "텐아이다", point: 7 }]), {
    nextPoint: 12, hint: "텐아이다(7점) 하나면 2위와 동점이에요",
  });
});
test("한 코스로 앞지른다", () => {
  assert.equal(rankHint(5, [20, 12], [{ name: "껌", point: 9 }]).hint, "껌(9점) 하나면 2위가 돼요");
});
test("한 코스로 모자라면 필요한 점수를 알려준다", () => {
  assert.equal(rankHint(5, [20], [{ name: "껌", point: 9 }]).hint, "15점만 더 모으면 1위와 동점이에요");
});
test("1위와 공동 1위", () => {
  assert.equal(rankHint(20, [20, 3], []).nextPoint, null);
});
