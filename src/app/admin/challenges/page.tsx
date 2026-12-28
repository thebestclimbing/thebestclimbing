import Link from "next/link";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/require-admin";
import { fetchAll, gradeOf, loadRoutes } from "@/lib/gamification/server";
import type { Challenge } from "@/types/database";
import ChallengeManager from "./ChallengeManager";

export default async function AdminChallengesPage() {
  if (!(await requireAdmin())) redirect("/login?next=/admin/challenges");
  const admin = createAdminClient();
  const [{ data, error }, achieved, routes] = await Promise.all([
    admin.from("challenges").select("*").order("sort_order").order("created_at"),
    fetchAll<{ challenge_id: string }>((a, b) =>
      admin.from("challenge_achievements").select("challenge_id").order("challenge_id").order("profile_id").range(a, b)
    ),
    loadRoutes(admin),
  ]);
  const counts: Record<string, number> = {};
  for (const a of achieved) counts[a.challenge_id] = (counts[a.challenge_id] ?? 0) + 1;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-2 text-2xl font-bold text-[var(--chalk)]">챌린지관리</h1>
      <p className="mb-6 text-sm text-[var(--chalk-muted)]">
        공개하면 회원이 다음에 접속할 때 지난 기록까지 포함해 판정하고 칭호를 줍니다.
      </p>
      {error ? (
        <p className="text-red-600">{error.message}</p>
      ) : (
        <ChallengeManager
          challenges={(data ?? []) as Challenge[]}
          counts={counts}
          routes={routes
            .map((r) => ({ id: r.id, name: r.name, grade: gradeOf(r), archived: !!r.archived_at }))
            .sort((a, b) => a.name.localeCompare(b.name, "ko"))}
        />
      )}
      <p className="mt-6">
        <Link href="/admin" className="text-sm text-[var(--chalk-muted)] underline hover:text-[var(--chalk)]">관리자 홈</Link>
      </p>
    </div>
  );
}
