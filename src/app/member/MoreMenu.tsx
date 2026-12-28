import Link from "next/link";
import { card } from "@/components/ui/kit";

/**
 * 새 메뉴에서 빠졌지만 아직 옮길 화면이 없는 기능들의 임시 입구.
 * 제거 여부가 정해지면 docs/renewal/removed-features.md 와 함께 정리한다.
 */
const LINKS = [
  { href: "/gallery", label: "사진첩" },
  { href: "/exercise/members", label: "회원 운동일지" },
  { href: "/statistics/route-holds", label: "루트별 평균 홀드수" },
  { href: "/statistics/route-completions", label: "루트별 완등" },
  { href: "/reservation", label: "일일체험 예약" },
];

export function MoreMenu({ isAdmin }: { isAdmin: boolean }) {
  return (
    <section className={`${card} px-[18px] py-4`}>
      <h2 className="mb-1 text-[15px] font-semibold text-[var(--chalk)]">다른 메뉴</h2>
      <ul className="grid grid-cols-2 gap-x-4 ">
        {(isAdmin ? [{ href: "/admin", label: "관리자" }, ...LINKS] : LINKS).map((l) => (
          <li key={l.href}><Link href={l.href} className="block py-2.5 text-[14px] text-[#4b5a52] hover:text-[var(--primary)]">{l.label} ›</Link></li>
        ))}
      </ul>
    </section>
  );
}
