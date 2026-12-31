import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { CAPTIONS } from "../captions.ts";
import { MOTION_DATA } from "./data.ts";

const json = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
const sizes = json("./sizes.json");
const colors = json("./base-colors.json");
const file = (path) => new URL(`../../../../public/gamification/${path}`, import.meta.url);

test("모든 코스에 움직임, 문구, 스탬프 그림이 있다", () => {
  const keys = Object.keys(MOTION_DATA).filter((key) => key !== "missed");
  assert.deepEqual(Object.keys(CAPTIONS).sort(), keys.sort());
  for (const key of keys) assert.ok(existsSync(file(`stamps/${key}.webp`)), `${key} 스탬프`);
});

test("장면에 쓰는 그림이 모두 있다", () => {
  for (const [key, motion] of Object.entries(MOTION_DATA)) {
    const { bg, focus, ...frames } = sizes[key];
    assert.ok(bg > 0 && focus[0] < focus[1], `${key} 크기`);
    const count = Object.keys(frames).length / 2;
    for (const [, frame] of motion.ch.f ?? []) assert.ok(frame >= 1 && frame <= count, `${key} ${frame}번 그림`);
    const paths = [`${key}/bg`, ...(motion.bg2 ? [`${key}/bg2`] : []), ...Object.keys(frames).map((id) => `${key}/${id}`)];
    for (const id of Object.keys(colors[key] ?? {})) paths.push(`${key}/${id}.mask`);
    for (const prop of motion.pr ?? []) if (prop.i) { paths.push(`props/${prop.i}`); assert.ok(sizes.props[prop.i], prop.i); }
    for (const path of paths) assert.ok(existsSync(file(`motions/${path}.webp`)), path);
  }
});

test("배경이 화면 아래까지 닿는다", () => {
  for (const [key, motion] of Object.entries(MOTION_DATA)) {
    const width = motion.bw ?? 390;
    assert.ok(motion.off <= 0 && motion.off + width * sizes[key].bg >= 615, key);
  }
});
