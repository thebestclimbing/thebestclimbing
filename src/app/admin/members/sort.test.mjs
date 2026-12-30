// 실행: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { getRemainingDays, sortMembers } from "./sort.ts";

const now = new Date("2026-12-30T15:00:00");
const m = (name, membership_end, latest_checked_at, created_at) => ({ name, membership_end, latest_checked_at, created_at });
const members = [
  m("다온", "2027-01-05", "2026-12-01T01:00:00+00:00", "2026-03-01T00:00:00+00:00"),
  m("가람", "2026-12-01", null, "2026-01-01T00:00:00+00:00"),
  m("라온", null, "2026-12-29T01:00:00+00:00", "2026-04-01T00:00:00+00:00"),
  m("나래", "2026-12-30", "2026-11-01T01:00:00+00:00", "2026-02-01T00:00:00+00:00"),
];
const names = (key, desc) => sortMembers(members, key, desc, now).map((x) => x.name).join(" ");

test("회원 정렬: 이름과 가입일", () => {
  assert.equal(names("name", false), "가람 나래 다온 라온");
  assert.equal(names("name", true), "라온 다온 나래 가람");
  assert.equal(names("joined", true), "라온 다온 나래 가람");
});

test("회원 정렬: 값이 없으면 방향과 상관없이 맨 뒤", () => {
  assert.equal(names("end", false), "가람 나래 다온 라온");
  assert.equal(names("end", true), "다온 나래 가람 라온");
  assert.equal(names("attendance", false), "나래 다온 라온 가람");
  assert.equal(names("attendance", true), "라온 다온 나래 가람");
});

test("회원 정렬: 잔여일수는 만료된 회원도 맨 뒤, 오늘 끝나는 회원은 0일", () => {
  assert.equal(getRemainingDays("2026-12-30", now), 0);
  assert.equal(names("remaining", false), "나래 다온 가람 라온");
  assert.equal(names("remaining", true), "다온 나래 가람 라온");
});

test("회원 정렬: 값이 같으면 이름순이고 원래 배열은 바꾸지 않는다", () => {
  const same = [m("나", "2027-01-01"), m("가", "2027-01-01")];
  assert.deepEqual(sortMembers(same, "end", true, now).map((x) => x.name), ["가", "나"]);
  assert.equal(same[0].name, "나");
});
