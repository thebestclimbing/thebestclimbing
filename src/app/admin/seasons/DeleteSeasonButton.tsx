"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SEASON_HALF_LABELS } from "@/types/database";
import type { RankSeason } from "@/types/database";

export default function DeleteSeasonButton({ season }: { season: RankSeason }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleDelete() {
    const label = `${season.year}년 ${SEASON_HALF_LABELS[season.half]}`;
    if (!confirm(`${label} 시즌을 삭제할까요?`)) return;
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.from("rank_seasons").delete().eq("id", season.id);
    setLoading(false);
    if (error) {
      alert(error.message);
      return;
    }
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={loading}
      aria-label={`${SEASON_HALF_LABELS[season.half]} ${season.year} 삭제`}
      className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-red-300 bg-white text-xs text-red-500 shadow-sm transition hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:bg-[var(--surface)] dark:text-red-400 dark:hover:bg-red-950"
    >
      ✕
    </button>
  );
}
