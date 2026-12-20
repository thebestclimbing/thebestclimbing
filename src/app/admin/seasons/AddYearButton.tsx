"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SubmitButton } from "@/components/SubmitButton";
import { RANK_TYPE_LABELS } from "@/types/database";
import type { RankType } from "@/types/database";

export default function AddYearButton({
  rankType,
  nextYear,
}: {
  rankType: RankType;
  nextYear: number;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleAdd() {
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase.from("rank_seasons").insert([
      { rank_type: rankType, year: nextYear, half: "spring", start_month: 1, end_month: 6 },
      { rank_type: rankType, year: nextYear, half: "winter", start_month: 7, end_month: 12 },
    ]);
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    router.refresh();
  }

  return (
    <div>
      <SubmitButton
        loading={loading}
        loadingLabel="추가 중..."
        type="button"
        onClick={handleAdd}
        className="btn-primary disabled:pointer-events-none"
      >
        {RANK_TYPE_LABELS[rankType]} {nextYear}년 시즌 추가
      </SubmitButton>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
