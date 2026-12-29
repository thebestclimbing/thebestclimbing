import { seasonEnded } from "@/lib/season-status";
import type { PointFormula } from "@/lib/season-score";
import { createClient } from "@/lib/supabase/server";
import { SEASON_HALF_LABELS } from "@/types/database";
import type { RankSeason } from "@/types/database";

export type FormulaSeason = { id: string; label: string; formula: PointFormula };

/** 코스 점수를 계산해 보여줄 시즌. 끝난 시즌의 점수는 바뀌지 않으므로 뺀다. */
export async function loadFormulaSeasons(): Promise<FormulaSeason[]> {
  const { data, error } = await (await createClient())
    .from("rank_seasons")
    .select("id, year, half, start_month, end_month, point_formula")
    .eq("rank_type", "indoor")
    .not("point_formula", "is", null)
    .order("year")
    .order("start_month");
  if (error) throw error;
  return ((data ?? []) as RankSeason[])
    .filter((s) => !seasonEnded(s))
    .map((s) => ({ id: s.id, label: `${s.year} ${SEASON_HALF_LABELS[s.half]}`, formula: s.point_formula! }));
}
