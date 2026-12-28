import assert from "node:assert/strict";
import test from "node:test";
import { phoneDigits, reservationAt, reservationTimes } from "./reservation.ts";

test("요일마다 예약할 수 있는 시간이 다르다", () => {
  assert.deepEqual([reservationTimes("2026-12-28")[0], reservationTimes("2026-12-28").at(-1)], ["11:00", "21:00"]);
  assert.equal(reservationTimes("2026-12-26").at(-1), "17:00");
  assert.deepEqual(reservationTimes("2026-12-27"), []);
  assert.deepEqual(reservationTimes(""), []);
});

test("예약 시각은 한국 시간으로 계산한다", () => {
  assert.equal(reservationAt("2026-12-28", "14:00")?.toISOString(), "2026-12-28T05:00:00.000Z");
  assert.equal(reservationAt("2026-12-27", "14:00"), null);
  assert.equal(reservationAt("2026-12-28", "23:00"), null);
  assert.equal(reservationAt("abc", "14:00"), null);
});

test("전화번호는 숫자만 남긴다", () => {
  assert.equal(phoneDigits("010-1234-5678"), "01012345678");
  assert.equal(phoneDigits("1234"), null);
});
