import test from "node:test";
import assert from "node:assert/strict";
import { cleanKinds, parseDevice, payloadOf } from "./kinds.ts";

const keys = { p256dh: "B".repeat(87), auth: "a".repeat(22) };

test("알림 기기: 브라우저 회사의 알림 서버 주소만 받는다", () => {
  for (const endpoint of ["https://fcm.googleapis.com/fcm/send/x", "https://web.push.apple.com/x", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://wns2-sg2p.notify.windows.com/w/?token=x"]) {
    assert.deepEqual(parseDevice({ endpoint, keys }), { endpoint, ...keys });
  }
  for (const endpoint of ["http://fcm.googleapis.com/x", "https://localhost/x", "https://evilfcm.googleapis.com.example.com/x", "https://notfcm.googleapis.com:8443/x", "https://xpush.apple.com/x", "https://a@fcm.googleapis.com/x", "글자"]) {
    assert.equal(parseDevice({ endpoint, keys }), null, endpoint);
  }
  assert.equal(parseDevice({ endpoint: "https://web.push.apple.com/x", keys: { ...keys, auth: "짧음" } }), null);
  assert.equal(parseDevice(null), null);
});

test("알림 종류: 모르는 값은 버린다", () => {
  assert.deepEqual(cleanKinds(["news", "x", "review", "news"]), ["review", "news"]);
  assert.deepEqual(cleanKinds("news"), []);
});

test("알림 내용은 4KB보다 작게 줄인다", () => {
  const text = payloadOf({ title: "가".repeat(500), body: "나".repeat(5000), url: "/" });
  assert.ok(Buffer.byteLength(text) < 3000);
  assert.ok(JSON.parse(text).title.endsWith("…"));
});
