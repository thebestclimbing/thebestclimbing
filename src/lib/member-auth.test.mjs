import assert from "node:assert/strict";
import test from "node:test";
import { isEmailOrEmpty, loginEmail, loginPassword, safeNext, visibleEmail } from "./member-auth.ts";

test("이메일이 없으면 전화번호로 로그인 주소를 만든다", () => {
  assert.equal(loginEmail("", "01012345678"), "01012345678@guest.local");
  assert.equal(loginEmail(" A@b.com ", "01012345678"), "a@b.com");
  assert.equal(loginPassword("5678"), "005678");
});

test("로그인용 주소는 화면에 보이지 않고 직접 적을 수도 없다", () => {
  assert.equal(visibleEmail("01012345678@guest.local"), "");
  assert.equal(visibleEmail(null), "");
  assert.equal(visibleEmail("a@b.com"), "a@b.com");
  assert.deepEqual(["", "a@b.com", "abc", "x@guest.local"].map(isEmailOrEmpty), [true, true, false, false]);
});

test("로그인 뒤에는 이 사이트 안으로만 이동한다", () => {
  assert.equal(safeNext("/board?type=photo"), "/board?type=photo");
  for (const bad of [null, "", "https://evil.com", "//evil.com", "/\\evil.com", "/\t/evil.com", "javascript:alert(1)"]) assert.equal(safeNext(bad), "/");
});
