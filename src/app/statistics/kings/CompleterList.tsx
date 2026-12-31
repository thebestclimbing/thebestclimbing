"use client";

import Link from "next/link";
import { useState } from "react";
import { MemberFace } from "@/components/gamification/MemberMark";
import { button, card, chip } from "@/components/ui/kit";
import type { Completer } from "@/lib/completers";
import type { ClimberLook } from "@/lib/gamification/look";
import type { ClimberType } from "@/types/database";

type Tab = { key: string; label: string; empty: string; rows: (Completer & { climberType: ClimberType | null; look: ClimberLook })[] };
const PAGE_SIZE = 20;

export default function CompleterList({ tabs }: { tabs: Tab[] }) {
  const [key, setKey] = useState(tabs[0].key);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const tab = tabs.find((t) => t.key === key) ?? tabs[0];

  return (
    <section className={`${card} p-[18px] md:px-[22px]`}>
      <h2 className="text-[18px] font-semibold text-[var(--chalk)]">완등한 회원</h2>
      {tabs.length > 1 && (
        <div className="mt-3 flex gap-2">
          {tabs.map((t) => <button key={t.key} type="button" aria-pressed={t === tab} onClick={() => { setKey(t.key); setLimit(PAGE_SIZE); }} className={chip(t === tab)}>{t.label}</button>)}
        </div>
      )}
      {tab.rows.length === 0 ? <p className="mt-4 text-[13px] text-[#4b5a52]">{tab.empty}</p> : (
        <ul className="mt-2 divide-y divide-[#e3e9e5]">
          {tab.rows.slice(0, limit).map((c) => (
            <li key={c.key}>
              <Link href={`/statistics/members/${c.profileId}`} className="flex h-[67px] items-center gap-3">
                <MemberFace type={c.climberType} look={c.look} name={c.name} />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-[var(--chalk)]">{c.name}</span>
                  <span className="mt-0.5 block truncate text-[13px] text-[var(--chalk-muted)]">{c.routeName}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {tab.rows.length > limit && <button type="button" onClick={() => setLimit(limit + PAGE_SIZE)} className={`${button.soft} mt-3`}>더 보기</button>}
    </section>
  );
}
