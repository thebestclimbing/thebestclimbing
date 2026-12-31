"use client";

import { useState } from "react";
import Link from "next/link";
import { Climber } from "@/components/gamification/Climber";
import { ProgressBar } from "@/components/gamification/Scene";
import { StampBadge } from "@/components/gamification/StampBadge";
import { bigCount, card, chip } from "@/components/ui/kit";
import type { ClimberLook } from "@/lib/gamification/look";
import type { ClimberType } from "@/types/database";

export type StampItem = { id: string; name: string; grade: string; stampKey: string | null; point: number | null; count: number; pending: boolean };

const FILTERS = [
  { key: "all", label: "전체" },
  { key: "done", label: "완등" },
  { key: "todo", label: "도전 전" },
] as const;

export default function StampBoard({ items, climberType, look, hint }: { items: StampItem[]; climberType: ClimberType | null; look: ClimberLook; hint: string }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const done = items.filter((i) => i.count > 0).length;
  const shown = items.filter((i) => filter === "all" || (filter === "done") === i.count > 0);
  return (
    <>
      <section className={`${card} flex items-center gap-3 px-5 py-3 md:block md:px-[22px] md:py-6`}>
        <div className="min-w-0 flex-1">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-[22px] text-[var(--chalk)] md:font-sans md:text-[14px]">{items.length}개 중 {done}개</h2>
            <span aria-hidden className={`${bigCount} hidden md:inline`}>{done}/{items.length}</span>
          </div>
          <ProgressBar value={done} max={items.length} label="모은 스탬프" />
          <p className="mt-2.5 text-[13px] text-[#4b5a52] md:hidden">{hint}</p>
        </div>
        <Climber type={climberType} look={look} pose="cheer" className="h-[98px] w-auto shrink-0 md:hidden" />
      </section>
      <div className="mt-4 flex gap-2 md:hidden">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)} className={chip(filter === f.key)}>{f.label}</button>
        ))}
      </div>
      <section className={`${card} mt-4 px-3 py-5 md:mt-5 md:px-[22px]`}>
        <p className="mb-4 text-center text-[13px] text-[#4b5a52] md:text-left">숫자는 완등한 횟수예요</p>
        {shown.length === 0 ? (
          <p className="py-6 text-center text-[14px] text-[var(--chalk-muted)]">{filter === "done" ? "아직 완등한 코스가 없어요" : "모든 코스를 완등했어요!"}</p>
        ) : (
          <ul className="grid grid-cols-3 gap-x-2 gap-y-5 md:grid-cols-6 lg:grid-cols-8">
            {shown.map((i) => (
              <li key={i.id}>
                <Link href={`/exercise/stamps/${i.id}`} className="flex flex-col items-center text-center">
                  <StampBadge name={i.name} grade={i.grade} stampKey={i.stampKey} count={i.count} pending={i.pending} className="w-[88px] md:w-[96px]" />
                  <span className={`mt-2 max-w-full truncate text-[15px] font-semibold ${i.count > 0 ? "text-[var(--chalk)]" : "text-[var(--chalk-muted)]"}`}>{i.name}</span>
                  <span className="text-[12px] text-[var(--chalk-muted)]">{i.grade}{i.point != null && ` · ${i.point}점`}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
