"use client";

import { useCallback, useState } from "react";
import { ChallengeBadge } from "@/components/gamification/ChallengeBadge";
import { card, chip } from "@/components/ui/kit";
import type { ChallengeState } from "@/lib/gamification/types";
import ChallengeRoutesModal from "./ChallengeRoutesModal";
import type { ChallengeDetail } from "./details";

const FILTERS = [
  { key: "all", label: "전체", match: () => true },
  { key: "done", label: "받은 것", match: (s: ChallengeState) => s.achieved },
  { key: "doing", label: "도전 중", match: (s: ChallengeState) => !s.achieved },
];

export default function ChallengeBoard({ states, details }: { states: ChallengeState[]; details: Record<string, ChallengeDetail> }) {
  const [filter, setFilter] = useState(FILTERS[0]);
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = states.find((s) => s.id === openId);
  const close = useCallback(() => setOpenId(null), []);
  // 받은 챌린지를 먼저 보여준다
  const shown = [...states.filter((s) => s.achieved), ...states.filter((s) => !s.achieved)].filter(filter.match);
  return (
    <>
      <div className="mt-5 flex gap-2 md:hidden">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" aria-pressed={filter.key === f.key} onClick={() => setFilter(f)} className={chip(filter.key === f.key)}>
            {f.label} {states.filter(f.match).length}
          </button>
        ))}
      </div>
      <ul className={`${card} mt-5 grid grid-cols-3 gap-x-1 gap-y-6 px-2 py-6 md:grid-cols-5 md:gap-y-8 md:px-7 md:py-8`}>
        {shown.map((s) => (
          <li key={s.id} className="relative flex flex-col items-center px-1 text-center transition has-[button:active]:scale-[.97] md:has-[button:hover]:-translate-y-1">
            <ChallengeBadge badgeKey={s.badgeKey} title="" achieved={s.achieved} className="w-[90px] md:w-[124px]" />
            <p className={`mt-1.5 text-[13px] font-semibold md:text-[14px] ${s.achieved ? "text-[var(--chalk)]" : "text-[#4b5a52]"}`}>{s.title}<span className="sr-only">{s.achieved ? " 받음" : " 도전 중"}</span></p>
            <p className="mt-1 text-[11px] text-[var(--chalk-muted)] md:text-[12px]">{s.description}</p>
            {s.achieved && (
              <button type="button" aria-haspopup="dialog" aria-label={`${s.title} 받은 기록 보기`} onClick={() => setOpenId(s.id)}
                className="absolute inset-0 cursor-pointer rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]" />
            )}
          </li>
        ))}
        {filter.key !== "done" && (
          <li className="flex flex-col items-center px-1 text-center">
            <span aria-hidden className="mt-3 flex h-[80px] w-[80px] items-center justify-center rounded-full border-2 border-dashed border-[#cfd6d2] bg-[#f3f5f4] font-display text-[28px] text-[var(--chalk-muted)] md:h-[112px] md:w-[112px]">?</span>
            <p className="mt-2.5 text-[14px] font-semibold text-[#4b5a52]">다음 챌린지</p>
            <p className="mt-1 text-[12px] text-[var(--chalk-muted)]">준비 중</p>
          </li>
        )}
        {filter.key === "done" && shown.length === 0 && <li className="col-span-full py-6 text-center text-[14px] text-[var(--chalk-muted)]">아직 받은 챌린지가 없어요</li>}
      </ul>
      {opened && details[opened.id] && <ChallengeRoutesModal challenge={opened} detail={details[opened.id]} onClose={close} />}
    </>
  );
}
