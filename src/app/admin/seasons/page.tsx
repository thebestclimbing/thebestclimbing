import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { RANK_TYPE_LABELS } from "@/types/database";
import type { RankSeason, RankType } from "@/types/database";
import SeasonEmblemGrid from "./SeasonEmblemGrid";
import AddYearButton from "./AddYearButton";
import DeleteYearButton from "./DeleteYearButton";

export default async function AdminSeasonsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  const rankType: RankType = type === "outdoor" ? "outdoor" : "indoor";

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin/seasons");

  const { data: myProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (myProfile?.role !== "admin") redirect("/");

  const { data: seasons, error } = await supabase
    .from("rank_seasons")
    .select("id, rank_type, year, half, start_month, end_month, created_at, updated_at")
    .eq("rank_type", rankType)
    .order("year", { ascending: false });

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="mb-4 text-2xl font-bold">시즌관리</h1>
        <p className="text-red-600">{error.message}</p>
      </div>
    );
  }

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

  const sortedList = [...list].sort((a, b) => {
    if (a.year !== b.year) return b.year - a.year;
    return a.half === "spring" ? -1 : b.half === "spring" ? 1 : 0;
  });
  const activeIds = list.filter((s) => isActive(s)).map((s) => s.id);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-[var(--chalk)]">시즌관리</h1>

      <div className="mb-6 flex gap-2">
        <Link
          href="/admin/seasons?type=indoor"
          className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
            rankType === "indoor"
              ? "bg-[var(--chalk)] text-[var(--surface)]"
              : "border border-[var(--border)] text-[var(--chalk-muted)]"
          }`}
        >
          {RANK_TYPE_LABELS.indoor}
        </Link>
        <Link
          href="/admin/seasons?type=outdoor"
          className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
            rankType === "outdoor"
              ? "bg-[var(--chalk)] text-[var(--surface)]"
              : "border border-[var(--border)] text-[var(--chalk-muted)]"
          }`}
        >
          {RANK_TYPE_LABELS.outdoor}
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <AddYearButton rankType={rankType} nextYear={nextYear} />
        {maxYear !== undefined && (
          <DeleteYearButton
            year={maxYear}
            seasonIds={list.filter((s) => s.year === maxYear).map((s) => s.id)}
          />
        )}
      </div>

      <SeasonEmblemGrid seasons={sortedList} activeIds={activeIds} />

      {years.length === 0 && (
        <p className="mt-4 text-[var(--chalk-muted)]">등록된 시즌이 없습니다. 연도를 추가해주세요.</p>
      )}

      <p className="mt-6">
        <Link
          href="/admin"
          className="text-sm text-[var(--chalk-muted)] underline hover:text-[var(--chalk)]"
        >
          관리자 홈
        </Link>
      </p>
    </div>
  );
}
