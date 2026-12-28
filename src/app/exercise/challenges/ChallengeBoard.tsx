"use client";

import { useState } from "react";
import { ChallengeBadge } from "@/components/gamification/ChallengeBadge";
import { ProgressBar } from "@/components/gamification/Scene";
import type { ChallengeState } from "@/lib/gamification/types";

const FILTERS = [
  { key: "all", label: "전체" },
  { key: "done", label: "받은 것" },
  { key: "doing", label: "도전 중" },
] as const;

export default function ChallengeBoard({ states }: { states: ChallengeState[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const shown = states.filter((s) => filter === "all" || (filter === "done") === s.achieved);
  return (
    <>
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
          {states.length === 0 ? "곧 첫 챌린지가 열려요." : "해당하는 챌린지가 없어요."}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {shown.map((s) => (
            <li key={s.id} className="card flex flex-col items-center rounded-2xl p-4 text-center">
              <ChallengeBadge badgeKey={s.badgeKey} title={s.title} achieved={s.achieved} className="w-20" />
              <p className="mt-2 font-semibold text-[var(--chalk)]">{s.title}</p>
              <p className="mb-3 mt-1 text-xs text-[var(--chalk-muted)]">{s.description}</p>
              <div className="mt-auto w-full">
                {s.achieved ? (
                  <p className="text-xs font-semibold text-[var(--primary)]">받았어요</p>
                ) : (
                  <>
                    <ProgressBar value={s.progress.current} max={s.progress.target} label={s.title} />
                    <p className="mt-1 text-xs text-[var(--chalk-muted)]">{s.progress.current}/{s.progress.target}</p>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
