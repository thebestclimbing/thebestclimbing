"use client";

import { useState } from "react";
import Link from "next/link";
import SeasonMonthRangeForm from "./SeasonMonthRangeForm";
import { SEASON_HALF_LABELS } from "@/types/database";
import type { RankSeason, SeasonHalf } from "@/types/database";

export default function SeasonYearCard({
  spring,
  winter,
  isActiveSpring,
  isActiveWinter,
}: {
  spring: RankSeason | null;
  winter: RankSeason | null;
  isActiveSpring: boolean;
  isActiveWinter: boolean;
}) {
  const [expanded, setExpanded] = useState<SeasonHalf | null>(null);

  function toggle(half: SeasonHalf) {
    setExpanded((prev) => (prev === half ? null : half));
  }

  const effectiveExpanded =
    (expanded === "spring" && !isActiveSpring) || (expanded === "winter" && !isActiveWinter)
      ? null
      : expanded;

  const expandedSeason = effectiveExpanded === "spring" ? spring : effectiveExpanded === "winter" ? winter : null;
  const expandedSibling = effectiveExpanded === "spring" ? winter : effectiveExpanded === "winter" ? spring : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-center gap-6">
        {spring && (
          <div className="card flex items-center justify-center rounded-2xl p-4">
            <SeasonEmblem
              season={spring}
              isActive={isActiveSpring}
              isExpanded={effectiveExpanded === "spring"}
              onClick={() => toggle("spring")}
            />
          </div>
        )}
        {winter && (
          <div className="card flex items-center justify-center rounded-2xl p-4">
            <SeasonEmblem
              season={winter}
              isActive={isActiveWinter}
              isExpanded={effectiveExpanded === "winter"}
              onClick={() => toggle("winter")}
            />
          </div>
        )}
      </div>
      {expandedSeason && (
        <div className="flex flex-col gap-2">
          <SeasonMonthRangeForm
            season={expandedSeason}
            sibling={expandedSibling}
            isActive={effectiveExpanded === "spring" ? isActiveSpring : isActiveWinter}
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
  isActive,
  isExpanded,
  onClick,
}: {
  season: RankSeason;
  isActive: boolean;
  isExpanded: boolean;
  onClick: () => void;
}) {
  const letter = season.half === "winter" ? "W" : "S";
  const label = `${SEASON_HALF_LABELS[season.half]} ${season.year}`;

  if (!isActive) {
    return (
      <div
        role="img"
        aria-label={`${label} (비활성)`}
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
