"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { button, card, ErrorText, fieldLabel, Select, Tag } from "@/components/ui/kit";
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

  const months = SEASON_MONTHS.map((m) => <option key={m} value={m}>{m}월</option>);
  return (
    <section className={`${card} p-[18px] md:p-[22px]`}>
      <h2 className="mb-3 flex items-center gap-2 text-[18px] font-semibold text-[var(--chalk)]">{season.year}년 {SEASON_HALF_LABELS[season.half]}{isActive && <Tag>진행중</Tag>}</h2>
      <div className="mb-3 grid grid-cols-2 gap-2.5">
        <label className="block min-w-0"><span className={fieldLabel}>시작</span><Select value={startMonth} onChange={(e) => setStartMonth(Number(e.target.value))}>{months}</Select></label>
        <label className="block min-w-0"><span className={fieldLabel}>끝</span><Select value={endMonth} onChange={(e) => setEndMonth(Number(e.target.value))}>{months}</Select></label>
      </div>
      <ErrorText>{error}</ErrorText>
      <button type="button" onClick={handleSave} disabled={loading} className={`${button.primary} mt-3`}>{loading ? "저장 중..." : "기간 저장"}</button>
      <Link href={`/admin/seasons/${season.id}`} className={`${button.soft} mt-2.5`}>문제 관리</Link>
    </section>
  );
}
