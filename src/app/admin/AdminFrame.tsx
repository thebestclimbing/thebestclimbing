import Link from "next/link";
import type { ReactNode } from "react";
import { card, Segmented } from "@/components/ui/kit";

const MENU = [
  { key: "members", href: "/admin/members", label: "회원" },
  { key: "routes", href: "/admin/routes", label: "코스" },
  { key: "outdoor-routes", href: "/admin/outdoor-routes", label: "외벽문제" },
  { key: "challenges", href: "/admin/challenges", label: "챌린지" },
  { key: "notices", href: "/admin/notices", label: "공지와 이벤트" },
  { key: "push", href: "/admin/push", label: "알림" },
  { key: "reservations", href: "/admin/reservations", label: "예약" },
  { key: "completions", href: "/admin/completions", label: "완등 인증" },
  { key: "attendance", href: "/admin/attendance", label: "출석" },
  { key: "board", href: "/admin/board", label: "게시판" },
  { key: "seasons", href: "/admin/seasons", label: "시즌" },
];

/** 제목 줄. 오른쪽에 등록 버튼을 놓을 수 있다. */
export function AdminTitle({ children, note, action }: { children: ReactNode; note?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-[28px] leading-9 text-[var(--chalk)]">{children}</h1>
        {note && <p className="mt-1 text-[14px] text-[var(--chalk-muted)]">{note}</p>}
      </div>
      {action}
    </div>
  );
}

export function NewsTabs({ current }: { current: "notices" | "events" }) {
  return <Segmented label="공지와 이벤트" value={current} className="mb-4 md:max-w-[360px]" items={[{ key: "notices", label: "공지", href: "/admin/notices" }, { key: "events", label: "이벤트", href: "/admin/events" }]} />;
}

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
