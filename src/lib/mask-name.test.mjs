import { test } from "node:test";
import assert from "node:assert/strict";
import { maskName, maskNames } from "./mask-name.ts";

test("이름 가운데를 가린다", () => {
  assert.equal(maskName("홍길동"), "홍*동");
  assert.equal(maskName("김영"), "김*");
  assert.equal(maskName("남궁민수"), "남**수");
});

test("가려서 같아진 사람만 이름을 보여준다", () => {
  assert.deepEqual(maskNames(["홍길동", "홍수동", "김나영"]), ["홍길동", "홍수동", "김*영"]);
});
