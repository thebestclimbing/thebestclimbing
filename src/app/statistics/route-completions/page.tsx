import { EmptyNote } from "@/components/ui/kit";
import { getExerciseLogsForStatistics } from "@/lib/statistics-logs";
import { GRADE_VALUES, GRADE_DETAILS } from "@/types/database";
import { RouteCompletionsClient } from "./RouteCompletionsClient";
import type { RouteStat } from "./RouteCompletionsClient";

type RouteAccum = {
  routeId: string;
  routeName: string;
  grade: string;
  gradeValue: string;
  gradeDetail: string;
  total: number;
  memberMap: Map<string, { memberName: string; completedAt: string }>;
  totalMemberMap: Map<string, { memberName: string; count: number; hasCompleted: boolean }>;
};

export default async function RouteCompletionsStatsPage() {
  const logsList = await getExerciseLogsForStatistics();

  const byRoute = new Map<string, RouteAccum>();
  for (const log of logsList) {
    const rid = log.route_id;
    if (!byRoute.has(rid)) {
      byRoute.set(rid, {
        routeId: rid,
        routeName: log.route?.name ?? "-",
        grade: `${log.route?.grade_value ?? ""}${log.route?.grade_detail ?? ""}`,
        gradeValue: log.route?.grade_value ?? "",
        gradeDetail: log.route?.grade_detail ?? "",
        total: 0,
        memberMap: new Map(),
        totalMemberMap: new Map(),
      });
    }
    const r = byRoute.get(rid)!;
    r.total += 1;
    const existing = r.totalMemberMap.get(log.profile_id);
    r.totalMemberMap.set(log.profile_id, {
      memberName: log.profile?.name ?? "-",
      count: (existing?.count ?? 0) + 1,
      hasCompleted: (existing?.hasCompleted ?? false) || log.is_completed,
    });
    if (log.is_completed) {
      const existing = r.memberMap.get(log.profile_id);
      if (!existing || log.logged_at > existing.completedAt) {
        r.memberMap.set(log.profile_id, {
          memberName: log.profile?.name ?? "-",
          completedAt: log.logged_at,
        });
      }
    }
  }

  const stats: RouteStat[] = Array.from(byRoute.values())
    .map((r) => {
      const completedMembers = Array.from(r.memberMap.entries())
        .map(([memberId, v]) => ({ memberId, ...v }))
        .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
      const totalMembers = Array.from(r.totalMemberMap.entries())
        .map(([memberId, v]) => ({ memberId, memberName: v.memberName, count: v.count, hasCompleted: v.hasCompleted }))
        .sort((a, b) => b.count - a.count);
      return {
        routeId: r.routeId,
        routeName: r.routeName,
        grade: r.grade,
        gradeValue: r.gradeValue,
        gradeDetail: r.gradeDetail,
        completed: completedMembers.length,
        total: r.total,
        completedMembers,
        totalMembers,
      };
    })
    .sort((a, b) => {
      const gvDiff = GRADE_VALUES.indexOf(b.gradeValue as never) - GRADE_VALUES.indexOf(a.gradeValue as never);
      if (gvDiff !== 0) return gvDiff;
      return GRADE_DETAILS.indexOf(b.gradeDetail as never) - GRADE_DETAILS.indexOf(a.gradeDetail as never);
    });

  return (
    <div className="mx-auto max-w-[1080px] pb-6 md:py-9">
      <h1 className="hidden font-display text-[27px] text-[var(--chalk)] md:block">루트별 완등</h1>
      <p className="mb-4 text-[14px] text-[var(--chalk-muted)] md:mt-1">난이도가 높은 순서예요. 숫자를 누르면 회원 목록이 나와요</p>
      {stats.length === 0 ? <EmptyNote>아직 기록이 없어요</EmptyNote> : <RouteCompletionsClient stats={stats} />}
    </div>
  );
}
