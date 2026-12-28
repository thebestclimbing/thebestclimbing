import { EmptyNote, Segmented } from "@/components/ui/kit";
import { AdminFrame, AdminTitle } from "../AdminFrame";
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from "@/lib/supabase/server";
import { RANK_TYPE_LABELS } from "@/types/database";
import type { RankSeason, RankType } from "@/types/database";
import SeasonEmblemGrid from "./SeasonEmblemGrid";
import AddSeasonModal from "./AddSeasonModal";

export default async function AdminSeasonsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  const rankType: RankType = type === "outdoor" ? "outdoor" : "indoor";

  await requireAdminPage("/admin/seasons");
  const supabase = await createClient();

  const { data: seasons, error } = await supabase
    .from("rank_seasons")
    .select("id, rank_type, year, half, start_month, end_month, created_at, updated_at")
    .eq("rank_type", rankType)
    .order("year", { ascending: false });

  if (error) throw error;

  const list = (seasons ?? []) as RankSeason[];
  const years = Array.from(new Set(list.map((s) => s.year))).sort((a, b) => b - a);
  const maxYear = years[0];
  const nextYear = (maxYear ?? new Date().getFullYear() - 1) + 1;

  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth() + 1;

  function isActive(s: RankSeason) {
    return s.year === todayYear && todayMonth >= s.start_month && todayMonth <= s.end_month;
  }

  function isPast(s: RankSeason) {
    return s.year < todayYear || (s.year === todayYear && s.end_month < todayMonth);
  }

  const sortedList = [...list].sort((a, b) => {
    if (a.year !== b.year) return b.year - a.year;
    return a.half === "spring" ? -1 : b.half === "spring" ? 1 : 0;
  });
  const activeIds = list.filter((s) => isActive(s)).map((s) => s.id);
  const coloredIds = list.filter((s) => !isPast(s)).map((s) => s.id);

  return (
    <AdminFrame current="seasons">
      <AdminTitle note="진행 중이거나 앞으로 올 시즌을 누르면 기간과 문제를 바꿀 수 있어요" action={<AddSeasonModal rankType={rankType} defaultYear={nextYear} />}>시즌</AdminTitle>
      <Segmented label="랭크 종류" value={rankType} className="mb-4 md:max-w-[360px]" items={(["indoor", "outdoor"] as const).map((key) => ({ key, label: RANK_TYPE_LABELS[key], href: `/admin/seasons?type=${key}` }))} />
      {list.length === 0 ? <EmptyNote>등록된 시즌이 없어요</EmptyNote> : <SeasonEmblemGrid key={rankType} seasons={sortedList} coloredIds={coloredIds} activeIds={activeIds} />}
    </AdminFrame>
  );
}
