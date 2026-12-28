import Link from "next/link";

/**
 * 새 메뉴에서 빠졌지만 아직 옮길 화면이 없는 기능들의 임시 입구.
 * 제거 여부가 정해지면 docs/renewal/removed-features.md 와 함께 정리한다.
 */
const LINKS = [
  { href: "/events", label: "이벤트" },
  { href: "/board", label: "게시판" },
  { href: "/feed", label: "피드" },
  { href: "/gallery", label: "사진첩" },
  { href: "/exercise/outdoor", label: "외벽 운동일지" },
  { href: "/exercise/members", label: "회원 운동일지" },
  { href: "/statistics/outdoor-ranking", label: "외벽랭크" },
  { href: "/statistics/member-completions", label: "회원별 루트 완등" },
  { href: "/statistics/route-holds", label: "루트별 평균 홀드수" },
  { href: "/statistics/route-completions", label: "루트별 완등" },
  { href: "/reservation", label: "일일체험 예약" },
  { href: "/games/speed-climbing", label: "게임" },
];

export function MoreMenu({ isAdmin }: { isAdmin: boolean }) {
  return (
    <section className="card mt-6 p-5">
      <h2 className="mb-3 font-semibold text-[var(--chalk)]">다른 메뉴</h2>
      <ul className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">
        {(isAdmin ? [{ href: "/admin", label: "관리자" }, ...LINKS] : LINKS).map((l) => (
          <li key={l.href}><Link href={l.href} className="block py-2.5 text-sm text-[var(--chalk)] hover:text-[var(--primary)]">{l.label} ›</Link></li>
        ))}
      </ul>
    </section>
  );
}
