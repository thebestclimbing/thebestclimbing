/** 회원이 고른 클라이머 색. 고르지 않은 부위는 넣지 않으며, 그때는 그림의 원래 색이 나온다. */
export const LOOK_PARTS = [
  { key: "hat", label: "모자", mark: "H" },
  { key: "top", label: "옷", mark: "T" },
  { key: "harness", label: "하네스", mark: "N" },
  { key: "shoes", label: "신발", mark: "S" },
  { key: "chalk", label: "초크백", mark: "B" },
] as const;

export type LookPart = (typeof LOOK_PARTS)[number]["key"];
export type ClimberLook = Partial<Record<LookPart, string>>;

export const LOOK_COLORS = [
  { name: "검정", hex: "#33373d" },
  { name: "흰색", hex: "#f7f6f1" },
  { name: "빨강", hex: "#e5383b" },
  { name: "주황", hex: "#ff8a2b" },
  { name: "노랑", hex: "#ffd02e" },
  { name: "초록", hex: "#23a55a" },
  { name: "민트", hex: "#4fcfb4" },
  { name: "하늘", hex: "#4db4ff" },
  { name: "파랑", hex: "#2a5fdc" },
  { name: "보라", hex: "#8a4fdc" },
  { name: "분홍", hex: "#ff86b8" },
] as const;

/** DB나 브라우저에서 온 값에서 쓸 수 있는 색만 남긴다. */
export function cleanLook(value: unknown): ClimberLook {
  const look: ClimberLook = {};
  if (!value || typeof value !== "object") return look;
  for (const { key } of LOOK_PARTS) {
    const color = (value as Record<string, unknown>)[key];
    if (typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)) look[key] = color.toLowerCase();
  }
  return look;
}

/** 같은 색이면 같은 글자가 된다. 아무 색도 고르지 않았으면 빈 글자 */
export function lookKey(look: ClimberLook | null | undefined): string {
  return look ? LOOK_PARTS.flatMap(({ key, mark }) => (look[key] ? [`${mark}${look[key]}`] : [])).join("") : "";
}

/** 부위마다 서로 다른 색을 무작위로 고른다. */
export function randomLook(random: () => number = Math.random): ClimberLook {
  const pool: string[] = LOOK_COLORS.map((c) => c.hex);
  return Object.fromEntries(LOOK_PARTS.map(({ key }) => [key, pool.splice(Math.floor(random() * pool.length), 1)[0]]));
}
