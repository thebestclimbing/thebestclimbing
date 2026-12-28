"use client";

import { useState } from "react";
import Link from "next/link";
import { ProgressBar } from "@/components/gamification/Scene";
import { StampBadge } from "@/components/gamification/StampBadge";

export type StampItem = { id: string; name: string; grade: string; stampKey: string | null; count: number; pending: boolean };

const FILTERS = [
  { key: "all", label: "전체" },
  { key: "done", label: "완등" },
  { key: "todo", label: "도전 전" },
] as const;

export default function StampBoard({ items }: { items: StampItem[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const done = items.filter((i) => i.count > 0).length;
  const shown = items.filter((i) => filter === "all" || (filter === "done") === i.count > 0);
  return (
    <>
      <h1 className="text-2xl font-bold text-[var(--chalk)]">내 스탬프</h1>
      <p className="mb-3 mt-1 text-sm text-[var(--chalk-muted)]">{items.length}개 중 {done}개를 모았어요</p>
      <ProgressBar value={done} max={items.length} label="모은 스탬프" />
      <div className="my-5 flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${filter === f.key ? "bg-[var(--primary)] text-white" : "border border-[var(--border)] bg-white text-[var(--chalk-muted)]"}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="card rounded-2xl p-6 text-sm text-[var(--chalk-muted)]">
          {filter === "done" ? "아직 완등한 코스가 없어요. 코스를 완등하면 스탬프가 찍혀요." : "해당하는 코스가 없어요."}
        </p>
      ) : (
        <ul className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 md:grid-cols-6">
          {shown.map((i) => (
            <li key={i.id}>
              <Link href={`/exercise/stamps/${i.id}`} className="flex flex-col items-center gap-1.5 text-center">
                <StampBadge name={i.name} grade={i.grade} stampKey={i.stampKey} count={i.count} pending={i.pending} className="w-full max-w-24" />
                <span className="text-sm font-semibold text-[var(--chalk)]">{i.name}</span>
                <span className="text-xs text-[var(--chalk-muted)]">{i.grade}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
