/** 홍길동 → 홍*동, 김영 → 김* */
export function maskName(name: string): string {
  const c = [...name.trim()];
  if (c.length <= 1) return c.join("");
  if (c.length === 2) return `${c[0]}*`;
  return `${c[0]}${"*".repeat(c.length - 2)}${c[c.length - 1]}`;
}

/** 가린 이름이 서로 같아 구분할 수 없는 사람만 이름을 그대로 보여준다. */
export function maskNames(names: string[]): string[] {
  const masked = names.map(maskName);
  return masked.map((m, i) => (masked.filter((x) => x === m).length > 1 ? names[i] : m));
}
