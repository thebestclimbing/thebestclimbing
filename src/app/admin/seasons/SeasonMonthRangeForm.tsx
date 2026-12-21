"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SubmitButton } from "@/components/SubmitButton";
import { SEASON_HALF_LABELS, SEASON_MONTHS } from "@/types/database";
import type { RankSeason } from "@/types/database";

export default function SeasonMonthRangeForm({
  season,
  sibling,
  isActive,
}: {
  season: RankSeason;
  sibling: RankSeason | null;
  isActive: boolean;
}) {
  const router = useRouter();
  const [startMonth, setStartMonth] = useState(season.start_month);
  const [endMonth, setEndMonth] = useState(season.end_month);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function validate(): string | null {
    if (startMonth > endMonth) return "시작월은 끝월보다 늦을 수 없습니다.";
    if (!sibling) return null;
    if (season.half === "spring" && endMonth >= sibling.start_month) {
      return `${SEASON_HALF_LABELS[sibling.half]}(${sibling.start_month}월 시작)와 겹칩니다.`;
    }
    if (season.half === "winter" && startMonth <= sibling.end_month) {
      return `${SEASON_HALF_LABELS[sibling.half]}(${sibling.end_month}월 종료)와 겹칩니다.`;
    }
    return null;
  }

  async function handleSave() {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("rank_seasons")
      .update({ start_month: startMonth, end_month: endMonth })
      .eq("id", season.id);
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    router.refresh();
  }

  return (
    <div className="rounded-xl border border-[var(--border)] p-4">
      <div className="mb-2 flex items-center gap-2">
        <span className="font-medium text-[var(--chalk)]">{SEASON_HALF_LABELS[season.half]}</span>
        {isActive && (
          <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-900 dark:text-green-300">
            진행중
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <select
          value={startMonth}
          onChange={(e) => setStartMonth(Number(e.target.value))}
          className="input-base"
        >
          {SEASON_MONTHS.map((m) => (
            <option key={m} value={m}>{m}월</option>
          ))}
        </select>
        <span className="text-[var(--chalk-muted)]">~</span>
        <select
          value={endMonth}
          onChange={(e) => setEndMonth(Number(e.target.value))}
          className="input-base"
        >
          {SEASON_MONTHS.map((m) => (
            <option key={m} value={m}>{m}월</option>
          ))}
        </select>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <div className="mt-3">
        <SubmitButton
          loading={loading}
          loadingLabel="저장 중..."
          type="button"
          onClick={handleSave}
          className="btn-primary disabled:pointer-events-none"
        >
          저장
        </SubmitButton>
      </div>
    </div>
  );
}
