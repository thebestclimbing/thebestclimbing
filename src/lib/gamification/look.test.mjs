import test from "node:test";
import assert from "node:assert/strict";
import { cleanLook, lookKey, LOOK_PARTS, randomLook } from "./look.ts";

test("정해진 부위의 색만 남긴다", () => {
  assert.deepEqual(cleanLook({ hat: "#FF86B8", top: "red", shoes: "#12345", harness: 3, wings: "#000000" }), { hat: "#ff86b8" });
  for (const bad of [null, undefined, "x", 1, []]) assert.deepEqual(cleanLook(bad), {});
});

test("색 순서가 달라도 같은 열쇠가 된다", () => {
  assert.equal(lookKey({ shoes: "#111111", hat: "#222222" }), lookKey({ hat: "#222222", shoes: "#111111" }));
  assert.equal(lookKey({}), "");
  assert.equal(lookKey(null), "");
});

test("섞기는 모든 부위에 서로 다른 색을 준다", () => {
  const look = randomLook(() => 0.999);
  assert.equal(Object.keys(look).length, LOOK_PARTS.length);
  assert.equal(new Set(Object.values(look)).size, LOOK_PARTS.length);
  assert.deepEqual(cleanLook(look), look);
});
