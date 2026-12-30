export type SortableMember = {
  name: string;
  membership_end: string | null;
  latest_checked_at: string | null;
  created_at: string;
};

export const SORTS = [
  { key: "name", label: "이름" },
  { key: "remaining", label: "회원권 잔여일수" },
  { key: "end", label: "회원권 종료일" },
  { key: "attendance", label: "최근 출석" },
  { key: "joined", label: "가입일" },
] as const;

export type SortKey = (typeof SORTS)[number]["key"];

/** 잔여일수: 회원권 종료일 - 오늘. 종료일이 없으면 null, 이미 지났으면 음수 */
export function getRemainingDays(membershipEnd: string | null, now = new Date()): number | null {
  if (!membershipEnd) return null;
  const end = new Date(membershipEnd + "T12:00:00");
  const today = new Date(now);
  end.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return Math.floor((end.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
}

function sortValue(member: SortableMember, key: SortKey, now: Date): string | number | null {
  switch (key) {
    case "name":
      return member.name;
    case "remaining": {
      // 만료된 회원은 남은 날이 없으므로 종료일이 없는 회원처럼 맨 뒤에 둔다
      const left = getRemainingDays(member.membership_end, now);
      return left !== null && left >= 0 ? left : null;
    }
    case "end":
      return member.membership_end;
    case "attendance":
      return member.latest_checked_at;
    case "joined":
      return member.created_at;
  }
}

/** 값이 없는 회원은 방향과 상관없이 맨 뒤, 값이 같으면 이름순 */
export function sortMembers<T extends SortableMember>(members: T[], key: SortKey, descending: boolean, now = new Date()): T[] {
  const byName = (a: T, b: T) => a.name.localeCompare(b.name, "ko");
  return members
    .map((member) => ({ member, value: sortValue(member, key, now) }))
    .sort((a, b) => {
      if (a.value === null || b.value === null) return Number(a.value === null) - Number(b.value === null) || byName(a.member, b.member);
      const order = typeof a.value === "number" && typeof b.value === "number" ? a.value - b.value : String(a.value).localeCompare(String(b.value), "ko");
      return (descending ? -order : order) || byName(a.member, b.member);
    })
    .map(({ member }) => member);
}
