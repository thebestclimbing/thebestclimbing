/**
 * 캐릭터·스탬프·배지 그림 목록.
 * 디자이너가 준 애셋.png에서 잘라냈다. 교체하려면 public/gamification 아래 같은 이름으로 덮어쓰면 된다.
 * 완등 모션의 그림은 public/gamification/motions, 움직임은 motion/data.ts 에 있다.
 * 아직 쓰지 않는 그림은 design-assets/gamification 에 있다.
 */
import type { ClimberType } from "@/types/database";
import { CAPTIONS } from "./captions";

export const CLIMBER_LABELS: Record<ClimberType, { name: string; color: string }> = {
  female: { name: "여자 클라이머", color: "코랄" },
  male: { name: "남자 클라이머", color: "오렌지" },
};

/** 스탬프 키 -> 시안의 코스 이름. 코스에 stamp_key가 없으면 이름이 같은 그림을 쓴다. */
export const STAMP_NAMES: Record<string, string> = {
  s01: "아장아장",
  s02: "알까기",
  s03: "껌",
  s04: "텐아이다",
  s05: "36계",
  s06: "살빼",
  s07: "이마트",
  s08: "간첩신고",
  s09: "딱손",
  s10: "떡볶이",
  s11: "별그대",
  s12: "부활1",
  s13: "부활2",
  s14: "꼬꼬댁",
  s15: "만만한걸",
  s16: "미정길",
  s17: "단무지",
  s18: "양로원",
  s19: "3.1절",
  s20: "I.go",
  s21: "어무이",
  s22: "44size",
  s23: "김밥",
  s24: "올림픽",
  s25: "오지탐험",
  s26: "삼식이",
  s27: "만두",
  s28: "조심해",
  s29: "부처핸접",
  s30: "개구리",
  s31: "꿈나무",
  s32: "허공",
  s33: "아부지",
  s34: "미니블랙",
  s35: "샤우팅",
  s36: "튀김",
  s37: "아마따",
  s38: "월드컵",
  s39: "휴식이필요해",
  s40: "국가대표",
  s41: "베스트새내기",
  s42: "크레용팝",
  s43: "졸업",
  s44: "껌빽",
  s45: "블랙파워",
  s46: "저승길",
  s47: "꼬랑지",
  s48: "가자1",
  s49: "비앤나",
  s50: "가자2",
  s51: "껌무지",
  s52: "사땡",
  s53: "꺼마따",
  s54: "껄림픽",
  s55: "허공오지",
};

/** 띄어쓰기와 뒤에 붙은 괄호는 무시한다. 예: "어무이(c/d)" -> "어무이" */
const normalize = (name: string) => name.replace(/\(.*?\)/g, "").replace(/\s+/g, "").toLowerCase();
const KEY_BY_NAME = new Map(Object.entries(STAMP_NAMES).map(([key, name]) => [normalize(name), key]));

export function stampArt(stampKey: string | null | undefined, routeName: string) {
  const key = stampKey && STAMP_NAMES[stampKey] ? stampKey : KEY_BY_NAME.get(normalize(routeName));
  return key ? `/gamification/stamps/${key}.webp` : null;
}

/** 배지 키 -> 시안의 칭호 이름 */
export const BADGE_NAMES: Record<string, string> = {
  b01: "언제까지 아장아장",
  b02: "베스트 찍먹왕",
  b03: "칠전팔기",
  b04: "꾸준왕",
  b05: "분식 마스터",
  b06: "직벽 편식쟁이",
  b07: "고난도 사냥꾼",
  b08: "거의 다 왔는데",
  b09: "중력 파괴자",
  b10: "개척자",
  b11: "스탬프 부자",
  b12: "껌빽 정복자",
  b13: "시작이 반",
};

export function badgeArt(badgeKey: string | null | undefined, achieved = true) {
  if (!badgeKey || !(BADGE_NAMES[badgeKey] || /^score[0-4]$/.test(badgeKey))) return null;
  return `/gamification/badges/${badgeKey}${achieved ? "" : "-off"}.webp`;
}

export interface Motion {
  /** 전용 장면이 없는 기본 모션은 "default" */
  key: string;
  label: string;
  caption: string;
}

const DEFAULT_MOTION: Motion = { key: "default", label: "기본 모션", caption: "끝까지 올라간 사람" };

/** 완등 모션. 코스에 motion_key가 없으면 이름이 같은 장면, 그것도 없으면 캐릭터가 뛰어오르는 기본 모션이 나온다. */
export const MOTIONS: Record<string, Motion> = {
  default: DEFAULT_MOTION,
  ...Object.fromEntries(Object.entries(STAMP_NAMES).map(([key, label]) => [key, { key, label, caption: CAPTIONS[key] }])),
};

export function routeMotion(motionKey: string | null | undefined, routeName: string): Motion {
  return MOTIONS[motionKey ?? ""] ?? MOTIONS[KEY_BY_NAME.get(normalize(routeName)) ?? ""] ?? DEFAULT_MOTION;
}
