import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { collectStamps, gradeRank, type ChallengeCondition } from "@/lib/gamification/evaluate";
import { gradeOf, loadMemberLogs, loadRoutes, seasonPoints, visibleRoutes, type Admin } from "@/lib/gamification/server";
import type { ClimberType } from "@/types/database";
import ExerciseTabs from "../ExerciseTabs";
import StampBoard from "./StampBoard";

/** 스탬프 개수만으로 받는 챌린지 중 다음 것. 예: 20개를 모으면 「스탬프 부자」 */
async function nextStampTitle(admin: Admin, collected: number) {
  const { data } = await admin
    .from("challenges")
    .select("title, condition")
    .eq("condition->>type", "completed_routes")
    .lte("publish_at", new Date().toISOString());
  return ((data ?? []) as { title: string; condition: ChallengeCondition }[])
    .flatMap(({ title, condition: c }) =>
      c.type === "completed_routes" && !c.wallTypes?.length && !c.gradeMin && !c.gradeMax && c.count > collected ? [{ title, count: c.count }] : [])
    .sort((a, b) => a.count - b.count)[0];
}

export default async function StampsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/exercise/stamps");

  const admin = createAdminClient();
  const [routes, points, { data: me }] = await Promise.all([
    loadRoutes(admin),
    seasonPoints(admin, "indoor"),
    admin.from("profiles").select("climber_type").eq("id", user.id).single(),
  ]);
  const stamps = collectStamps(await loadMemberLogs(admin, user.id, routes));
  const next = await nextStampTitle(admin, stamps.size);
  const items = visibleRoutes(routes, stamps)
    .map((r) => {
      const stamp = stamps.get(r.id);
      return {
        id: r.id,
        name: r.name,
        grade: gradeOf(r),
        stampKey: r.stamp_key,
        point: points.get(r.id) ?? null,
        count: stamp?.count ?? 0,
        pending: !!stamp && stamp.pending === stamp.count,
      };
    })
    // 시안: 완등한 코스를 먼저, 그다음 쉬운 코스부터
    .sort((a, b) => Number(b.count > 0) - Number(a.count > 0) || gradeRank(a.grade) - gradeRank(b.grade) || a.name.localeCompare(b.name, "ko"));

  return (
    <div className="mx-auto max-w-[1080px] pb-6 md:py-9">
      <ExerciseTabs current="stamps" />
      <StampBoard
        items={items}
        climberType={(me?.climber_type as ClimberType | null) ?? null}
        hint={next ? `${next.count}개를 모으면 「${next.title}」` : "코스를 완등하면 스탬프가 찍혀요"}
      />
    </div>
  );
}
