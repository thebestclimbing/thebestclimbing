import Link from "next/link";
import type { ReactNode } from "react";
import { card } from "@/components/ui/kit";

const MENU = [
  { key: "members", href: "/admin/members", label: "회원" },
  { key: "routes", href: "/admin/routes", label: "코스" },
  { key: "challenges", href: "/admin/challenges", label: "챌린지" },
  { key: "notices", href: "/admin/notices", label: "공지와 이벤트" },
  { key: "reservations", href: "/admin/reservations", label: "예약" },
  { key: "completions", href: "/admin/completions", label: "완등 인증" },
];

/** 관리자 화면 틀: 왼쪽 메뉴, 가운데 내용, 오른쪽 미리보기(선택) */
export function AdminFrame({ current, children, side }: { current: string; children: ReactNode; side?: ReactNode }) {
  return (
    <div className={`grid gap-6 pb-6 pt-4 md:py-9 lg:items-start ${side ? "lg:grid-cols-[180px_minmax(0,1fr)_280px] xl:grid-cols-[200px_minmax(0,1fr)_360px]" : "lg:grid-cols-[200px_minmax(0,1fr)]"}`}>
      <nav aria-label="관리자 메뉴" className={`${card} hidden px-[22px] py-[22px] lg:block`}>
        <ul className="divide-y divide-[#e3e9e5]">
          {MENU.map((m) => (
            <li key={m.key}>
              <Link href={m.href} aria-current={m.key === current ? "page" : undefined}
                className={`flex h-[47px] items-center text-[15px] font-semibold hover:text-[var(--primary)] ${m.key === current ? "text-[var(--primary)]" : "text-[var(--chalk)]"}`}>{m.label}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0">{children}</div>
      {side}
    </div>
  );
}
