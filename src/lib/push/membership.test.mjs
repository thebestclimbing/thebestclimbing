import test from "node:test";
import assert from "node:assert/strict";
import { addDays, membershipMessage } from "./membership.ts";

test("만료 알림: 달과 해를 넘겨도 날짜가 맞다", () => {
  assert.equal(addDays("2026-12-30", 7), "2027-01-06");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
});

test("만료 알림: 남은 날에 맞는 문구", () => {
  assert.equal(membershipMessage(7, "2027-01-06").title, "회원권이 일주일 뒤 끝나요");
  assert.equal(membershipMessage(1, "2027-01-01").title, "회원권이 내일 끝나요");
  assert.match(membershipMessage(1, "2027-01-01").body, /^1월 1일까지/);
});
