import { ProgressBar } from "@/components/gamification/Scene";
import { card, EmptyNote } from "@/components/ui/kit";
import { getExerciseLogsForStatistics } from "@/lib/statistics-logs";

export default async function RouteHoldsStatsPage() {
  const logsList = await getExerciseLogsForStatistics();

  const byRouteHold = new Map<
    string,
    { name: string; gradeValue: string; gradeDetail: string; holdCount: number; holds: number[] }
  >();
  for (const log of logsList) {
    const rid = log.route_id;
    if (!byRouteHold.has(rid)) {
      byRouteHold.set(rid, {
        name: log.route.name,
        gradeValue: log.route.grade_value ?? "",
        gradeDetail: log.route.grade_detail ?? "",
        holdCount: log.route.hold_count ?? 0,
        holds: [],
      });
    }
    byRouteHold.get(rid)!.holds.push(log.progress_hold_count);
  }
  const stats = Array.from(byRouteHold.entries()).map(([id, v]) => ({
    routeId: id,
    routeName: v.name,
    grade: `${v.gradeValue}${v.gradeDetail}`,
    holdCount: v.holdCount,
    avgHold:
      v.holds.length > 0
        ? (v.holds.reduce((a, b) => a + b, 0) / v.holds.length).toFixed(1)
        : "-",
    count: v.holds.length,
  }));

  return (
    <div className="mx-auto max-w-[1080px] pb-6 md:py-9">
      <h1 className="hidden font-display text-[27px] text-[var(--chalk)] md:block">루트별 평균 홀드수</h1>
      <p className="mb-4 text-[14px] text-[var(--chalk-muted)] md:mt-1">기록 한 번에 평균 몇 홀드를 진행했는지 보여줘요</p>
      {stats.length === 0 ? <EmptyNote>아직 기록이 없어요</EmptyNote> : (
        <ul className={`${card} px-[18px] py-2 md:grid md:grid-cols-2 md:gap-x-10 md:px-[22px]`}>
          {stats.map((s) => (
            <li key={s.routeId} className="border-b border-[#e3e9e5] py-3.5 last:border-0">
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <span className="flex min-w-0 items-baseline gap-1.5"><span className="truncate text-[15px] font-semibold text-[var(--chalk)]">{s.routeName}</span><span className="shrink-0 text-[12px] text-[var(--chalk-muted)]">{s.grade}</span></span>
                <span className="shrink-0 text-[13px] text-[var(--chalk-muted)]"><b className="font-display text-[18px] font-normal text-[var(--primary)]">{s.avgHold}</b> / {s.holdCount}홀드</span>
              </div>
              <ProgressBar value={Number(s.avgHold)} max={s.holdCount} label={`${s.routeName} 평균 홀드`} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
