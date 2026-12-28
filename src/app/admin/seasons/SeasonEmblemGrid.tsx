"use client";

import { useState } from "react";
import { card, Tag } from "@/components/ui/kit";
import { DeleteButton } from "../DeleteButton";
import SeasonMonthRangeForm from "./SeasonMonthRangeForm";
import { SEASON_HALF_LABELS } from "@/types/database";
import type { RankSeason } from "@/types/database";

export default function SeasonEmblemGrid({
  seasons,
  coloredIds,
  activeIds,
}: {
  seasons: RankSeason[];
  /** 지난 시즌이 아닌(현재 진행중 + 미래) 시즌 id — 색상·클릭 가능 여부를 결정 */
  coloredIds: string[];
  /** 지금 진행중인 시즌 id — 삭제 버튼 숨김 여부를 결정 */
  activeIds: string[];
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  function toggle(id: string) {
    setExpandedId((prev) => (prev === id ? null : id));
  }

  const effectiveExpandedId = expandedId && coloredIds.includes(expandedId) ? expandedId : null;
  const expandedSeason = seasons.find((s) => s.id === effectiveExpandedId) ?? null;
  const expandedSibling = expandedSeason
    ? seasons.find((s) => s.year === expandedSeason.year && s.half !== expandedSeason.half) ?? null
    : null;

  return (
    <div className="flex flex-col gap-4">
      <ul className={`${card} grid grid-cols-3 gap-x-3 gap-y-6 p-[22px] sm:grid-cols-4 md:grid-cols-5`}>
        {seasons.map((season) => {
          const label = `${season.year}년 ${SEASON_HALF_LABELS[season.half]}`;
          const usable = coloredIds.includes(season.id);
          const open = effectiveExpandedId === season.id;
          return (
            <li key={season.id} className="flex flex-col items-center text-center">
              <button type="button" disabled={!usable} onClick={() => toggle(season.id)} aria-expanded={usable ? open : undefined} aria-label={usable ? `${label} 정보 수정` : `${label} (지난 시즌)`}
                className={`flex h-20 w-20 flex-col items-center justify-center rounded-full transition ${usable ? "bg-[var(--primary-muted)] text-[var(--primary)] hover:brightness-95" : "bg-[#eef1ef] text-[#a9b2ad]"} ${open ? "ring-2 ring-[var(--primary)] ring-offset-2" : ""}`}>
                <span className="font-display text-[26px] leading-7">{season.half === "winter" ? "W" : "S"}</span>
                <span className="text-[12px]">{season.year}</span>
              </button>
              <span className="mt-2 text-[13px] text-[#4b5a52]">{SEASON_HALF_LABELS[season.half]}</span>
              {activeIds.includes(season.id) ? <span className="flex h-9 items-center"><Tag>진행중</Tag></span>
                : <DeleteButton table="rank_seasons" id={season.id} label={`${label} 삭제`} confirmText={`${label} 시즌을 삭제할까요?`} className="h-9 px-3 text-[12px] text-[var(--chalk-muted)] hover:text-[#d63b40] disabled:opacity-50" />}
            </li>
          );
        })}
      </ul>
      {expandedSeason && <SeasonMonthRangeForm key={expandedSeason.id} season={expandedSeason} sibling={expandedSibling} isActive={activeIds.includes(expandedSeason.id)} />}
    </div>
  );
}
