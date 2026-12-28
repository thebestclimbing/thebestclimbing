/**
 * 캐릭터·스탬프·배지 그림 목록.
 * 지금 그림은 디자인 시안(디자인.png)에서 잘라낸 임시본이다.
 * 원본 파일이 오면 public/gamification 아래 같은 이름으로 덮어쓰면 된다.
 */
import type { ClimberType } from "@/types/database";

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
};

/** 컬러 그림이 있는 스탬프. 나머지는 회색 그림에 색을 입혀 보여준다. */
const COLOR_STAMPS = new Set(["s01", "s02", "s03", "s05", "s23", "s24"]);

const normalize = (name: string) => name.replace(/\s+/g, "").toLowerCase();
const STAMP_BY_NAME = new Map(Object.entries(STAMP_NAMES).map(([key, name]) => [normalize(name), key]));

export function stampArt(stampKey: string | null | undefined, routeName: string) {
  const key = stampKey && STAMP_NAMES[stampKey] ? stampKey : STAMP_BY_NAME.get(normalize(routeName));
  if (!key) return null;
  const color = COLOR_STAMPS.has(key);
  return { src: `/gamification/stamps/${color ? key.replace("s", "c") : key}.webp`, color };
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

const COLOR_BADGES: Record<string, string> = { b01: "b01", b02: "b02", b03: "b03", b04: "c04", b05: "c05", b07: "c07", b09: "c09", b10: "c10", b11: "c11" };

export function badgeArt(badgeKey: string | null | undefined) {
  if (!badgeKey) return null;
  const score = /^score([0-4])$/.exec(badgeKey);
  if (score) return { src: `/gamification/badges/${badgeKey}.webp`, color: Number(score[1]) < 2 };
  if (!BADGE_NAMES[badgeKey]) return null;
  const file = COLOR_BADGES[badgeKey];
  return { src: `/gamification/badges/${file ?? badgeKey}.webp`, color: !!file };
}

/** 완등 모션. 내 캐릭터용 전용 그림이 없으면 캐릭터가 뛰어오르는 기본 모션이 나온다. */
export const MOTIONS: Record<string, { label: string; caption: string; images?: Partial<Record<ClimberType, string>>; routeName?: string }> = {
  default: { label: "기본 모션", caption: "끝까지 올라간 사람" },
  gum: { label: "껌", caption: "한번 붙으면 안 떨어지는 사람", images: { male: "/gamification/motion/gum.webp" }, routeName: "껌" },
};

export function routeMotion(motionKey: string | null | undefined, routeName: string) {
  if (motionKey && MOTIONS[motionKey]) return MOTIONS[motionKey];
  return Object.values(MOTIONS).find((m) => m.routeName === routeName.trim()) ?? MOTIONS.default;
}

/** "아깝다!" 화면 그림. 없으면 암벽 배경 위에 캐릭터가 나온다. */
export const MISSED_IMAGES: Partial<Record<ClimberType, string>> = { female: "/gamification/motion/missed-female.webp" };
