import assert from "node:assert/strict";
import test from "node:test";
import { sized, splitMedia } from "./media.ts";
import { parseNoticeInfo } from "./notice-info.ts";

test("공지 본문에서 일시·장소·숙소 줄을 꺼낸다", () => {
  const { info, rest } = parseNoticeInfo("장소 : 고창 선운산\r\n일시: 11.7~8\n\n\n준비물 : 헬멧\n숙소：다정민박");
  assert.deepEqual(info, [{ label: "일시", value: "11.7~8" }, { label: "장소", value: "고창 선운산" }, { label: "숙소", value: "다정민박" }]);
  assert.equal(rest, "준비물 : 헬멧");
});

test("같은 항목이 두 번 나오거나 너무 길면 본문에 남긴다", () => {
  const long = `장소 : ${"가".repeat(41)}`;
  const { info, rest } = parseNoticeInfo(`일시 : 1일\n일시 : 2일\n${long}\n숙소 :`);
  assert.deepEqual(info, [{ label: "일시", value: "1일" }]);
  assert.equal(rest, `일시 : 2일\n${long}\n숙소 :`);
});

test("사진과 완등 카드를 나눈다", () => {
  const photo = { type: "image", url: "u" };
  const climb = { type: "climb", name: "껌" };
  assert.deepEqual(splitMedia([photo, climb]), { photos: [photo], climb });
  assert.deepEqual(splitMedia(null), { photos: [], climb: null });
});

test("사진 주소에 크기를 붙인다", () => {
  assert.equal(sized("https://x/upload/v1/a.jpg", 600, 1.5), "https://x/upload/w_600,h_400,c_fill,g_auto,q_auto,f_auto/v1/a.jpg");
});
