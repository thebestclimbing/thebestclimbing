import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { RANK_TYPE_LABELS } from "@/types/database";
import type { RankSeason, RankType } from "@/types/database";
import SeasonMonthRangeForm from "./SeasonMonthRangeForm";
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

      <div className="mb-6">
        <AddYearButton rankType={rankType} nextYear={nextYear} />
      </div>

      <div className="flex flex-col gap-4">
        {years.map((year) => {
          const seasonsOfYear = list.filter((s) => s.year === year);
          const spring = seasonsOfYear.find((s) => s.half === "spring") ?? null;
          const winter = seasonsOfYear.find((s) => s.half === "winter") ?? null;
          return (
            <div key={year} className="card rounded-2xl p-6">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[var(--chalk)]">{year}년</h2>
                {year === maxYear && (
                  <DeleteYearButton year={year} seasonIds={seasonsOfYear.map((s) => s.id)} />
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {spring && (
                  <div className="flex flex-col gap-2">
                    <SeasonMonthRangeForm season={spring} sibling={winter} isActive={isActive(spring)} />
                    <Link
                      href={`/admin/seasons/${spring.id}`}
                      className="text-center text-sm text-[var(--chalk-muted)] underline hover:text-[var(--chalk)]"
                    >
                      문제 관리 →
                    </Link>
                  </div>
                )}
                {winter && (
                  <div className="flex flex-col gap-2">
                    <SeasonMonthRangeForm season={winter} sibling={spring} isActive={isActive(winter)} />
                    <Link
                      href={`/admin/seasons/${winter.id}`}
                      className="text-center text-sm text-[var(--chalk-muted)] underline hover:text-[var(--chalk)]"
                    >
                      문제 관리 →
                    </Link>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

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
