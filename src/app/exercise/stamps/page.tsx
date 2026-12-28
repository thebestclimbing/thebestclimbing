import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { collectStamps, gradeRank } from "@/lib/gamification/evaluate";
import { gradeOf, loadMemberLogs, loadRoutes, visibleRoutes } from "@/lib/gamification/server";
import ExerciseTabs from "../ExerciseTabs";
import StampBoard from "./StampBoard";

export default async function StampsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/exercise/stamps");

  const admin = createAdminClient();
  const routes = await loadRoutes(admin);
  const stamps = collectStamps(await loadMemberLogs(admin, user.id, routes));
  const items = visibleRoutes(routes, stamps)
    .map((r) => {
      const stamp = stamps.get(r.id);
      return {
        id: r.id,
        name: r.name,
        grade: gradeOf(r),
        stampKey: r.stamp_key,
        count: stamp?.count ?? 0,
        pending: !!stamp && stamp.pending === stamp.count,
      };
    })
    .sort((a, b) => gradeRank(a.grade) - gradeRank(b.grade) || a.name.localeCompare(b.name, "ko"));

  return (
    <div className="renewal mx-auto max-w-4xl px-4 py-8">
      <ExerciseTabs />
      <StampBoard items={items} />
    </div>
  );
}
