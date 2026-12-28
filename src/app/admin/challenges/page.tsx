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

  if (error) throw error;
  return (
    <ChallengeManager
      challenges={(data ?? []) as Challenge[]}
      counts={counts}
      routes={routes
        .map((r) => ({ id: r.id, name: r.name, grade: gradeOf(r), archived: !!r.archived_at }))
        .sort((a, b) => a.name.localeCompare(b.name, "ko"))}
    />
  );
}
