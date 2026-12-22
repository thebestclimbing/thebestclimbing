"use client";

import { useState } from "react";
import Link from "next/link";
import SeasonMonthRangeForm from "./SeasonMonthRangeForm";
import DeleteSeasonButton from "./DeleteSeasonButton";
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
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap justify-center gap-4">
        {seasons.map((season) => {
          const isColored = coloredIds.includes(season.id);
          const isActiveSeason = activeIds.includes(season.id);
          return (
            <div
              key={season.id}
              className="card relative flex items-center justify-center rounded-2xl p-4"
            >
              <SeasonEmblem
                season={season}
                isColored={isColored}
                isExpanded={effectiveExpandedId === season.id}
                onClick={() => toggle(season.id)}
              />
              {!isActiveSeason && <DeleteSeasonButton season={season} />}
            </div>
          );
        })}
      </div>
      {expandedSeason && (
        <div className="mx-auto flex w-full max-w-sm flex-col gap-2">
          <SeasonMonthRangeForm
            season={expandedSeason}
            sibling={expandedSibling}
            isActive={activeIds.includes(expandedSeason.id)}
          />
          <Link
            href={`/admin/seasons/${expandedSeason.id}`}
            className="text-center text-sm text-[var(--chalk-muted)] underline hover:text-[var(--chalk)]"
          >
            문제 관리 →
          </Link>
        </div>
      )}
    </div>
  );
}

function SeasonEmblem({
  season,
  isColored,
  isExpanded,
  onClick,
}: {
  season: RankSeason;
  isColored: boolean;
  isExpanded: boolean;
  onClick: () => void;
}) {
  const letter = season.half === "winter" ? "W" : "S";
  const label = `${SEASON_HALF_LABELS[season.half]} ${season.year}`;

  if (!isColored) {
    return (
      <div
        role="img"
        aria-label={`${label} (지난 시즌)`}
        className="flex h-20 w-20 flex-col items-center justify-center rounded-full bg-gray-200 text-gray-400 dark:bg-gray-800 dark:text-gray-600"
      >
        <span className="text-2xl font-bold">{letter}</span>
        <span className="text-xs">{season.year}</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label} 정보 수정`}
      aria-expanded={isExpanded}
      className={`flex h-20 w-20 flex-col items-center justify-center rounded-full bg-green-100 text-green-700 shadow-sm transition hover:scale-105 hover:shadow-md dark:bg-green-900 dark:text-green-300 ${
        isExpanded ? "ring-2 ring-green-500 ring-offset-2 ring-offset-[var(--surface)]" : ""
      }`}
    >
      <span className="text-2xl font-bold">{letter}</span>
      <span className="text-xs">{season.year}</span>
    </button>
  );
}
