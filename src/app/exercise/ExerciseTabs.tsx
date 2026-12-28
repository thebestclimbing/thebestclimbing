"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/exercise", label: "일지" },
  { href: "/exercise/stamps", label: "스탬프" },
  { href: "/exercise/challenges", label: "챌린지" },
];

export default function ExerciseTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="운동일지" className="renewal mb-6 flex gap-1 rounded-2xl bg-[var(--surface-muted)] p-1">
      {TABS.map((tab) => {
        const on = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={on ? "page" : undefined}
            className={`flex-1 rounded-xl py-2.5 text-center text-sm font-semibold transition ${on ? "bg-white text-[var(--primary)] shadow-sm" : "text-[var(--chalk-muted)]"}`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
