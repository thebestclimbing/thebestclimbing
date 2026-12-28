"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

/** AppShell이 조회한 관리자 여부. 메뉴 표시용이며 실제 권한은 /admin 화면과 DB가 확인한다. */
export const IsAdminContext = createContext(false);

const ADMIN_LINKS = [
  { href: "/admin/members", label: "회원관리" },
  { href: "/admin/routes", label: "암벽문제" },
  { href: "/admin/outdoor-routes", label: "외벽문제" },
  { href: "/admin/attendance", label: "출석관리" },
  { href: "/admin/reservations", label: "예약관리" },
  { href: "/admin/completions", label: "완등관리" },
  { href: "/admin/challenges", label: "챌린지관리" },
  { href: "/admin/notices", label: "공지관리" },
  { href: "/admin/events", label: "이벤트관리" },
  { href: "/admin/board", label: "게시판관리" },
  { href: "/admin/seasons", label: "시즌관리" },
];

/** 상단 메뉴의 관리자 드롭다운. 관리자가 아니면 아무것도 그리지 않는다. */
export function AdminMenu({ className, align = "left" }: { className: string; align?: "left" | "right" }) {
  const isAdmin = useContext(IsAdminContext);
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!isAdmin) return null;

  return (
    <div ref={box} className="relative z-50">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={`flex items-center gap-1 whitespace-nowrap ${className}`}>
        관리자
        <ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <ul className={`absolute top-full mt-2 grid w-[260px] grid-cols-2 rounded-2xl bg-white p-2 shadow-[0_8px_28px_rgba(23,60,38,.18)] ${align === "right" ? "right-0" : "left-0"}`}>
          {ADMIN_LINKS.map((l) => {
            const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
            return (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined}
                  className={`block rounded-xl px-3 py-2.5 text-[14px] hover:bg-[var(--primary-muted)] ${active ? "font-semibold text-[var(--primary)]" : "text-[var(--chalk)]"}`}>
                  {l.label}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
