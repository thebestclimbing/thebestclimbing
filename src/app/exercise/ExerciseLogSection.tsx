"use client";

import React, { useMemo, useState } from "react";
import { LogResultFlow } from "@/components/gamification/LogResultFlow";
import type { LogResult } from "@/lib/gamification/types";
import ExerciseLogAddSection from "./ExerciseLogAddSection";
import ExerciseLogList from "./ExerciseLogList";
import type { GradeDetail, GradeValue } from "@/types/database";

interface RouteRow {
  id: string;
  wall_type: string;
  grade_value: string;
  grade_detail: string;
  name: string;
  hold_count: number;
}

interface LogItem {
  id: string;
  season_id: string | null;
  progress_hold_count: number;
  attempt_count: number;
  is_completed: boolean;
  completion_requested: boolean;
  rejected_at?: string | null;
  is_round_trip: boolean;
  round_trip_count: number;
  logged_at: string;
  memo: string | null;
  route: {
    id: string;
    wall_type: string;
    grade_value: GradeValue;
    grade_detail: GradeDetail;
    name: string;
    hold_count: number;
  };
}

export default function ExerciseLogSection({
  profileId,
  routes,
  completedRouteIds,
  eventRouteIds,
  logs,
  completedRouteSeasonDates,
  initialRouteId,
  openForm = false,
  children,
}: {
  profileId: string;
  routes: RouteRow[];
  completedRouteIds: string[];
  eventRouteIds: string[];
  logs: LogItem[];
  completedRouteSeasonDates: Record<string, string>;
  initialRouteId?: string;
  /** 기록하기로 들어오면 입력 폼을 열어 둔다 */
  openForm?: boolean;
  children?: React.ReactNode;
}) {
  const [result, setResult] = useState<LogResult | null>(null);
  // 다시 도전하면 같은 코스를 고른 채 폼을 새로 연다
  const [retry, setRetry] = useState({ routeId: initialRouteId, key: 0 });

  const lastProgress = useMemo(() => {
    const map: Record<string, number> = {};
    for (const log of logs) if (!(log.route.id in map)) map[log.route.id] = log.progress_hold_count;
    return map;
  }, [logs]);

  return (
    <>
      <ExerciseLogAddSection
        key={retry.key}
        initialRouteId={retry.routeId}
        openForm={openForm}
        lastProgress={lastProgress}
        routes={routes}
        completedRouteIds={completedRouteIds}
        eventRouteIds={eventRouteIds}
        onSaved={setResult}
      />
      {children}
      <section className="mt-8 lg:mt-10">
        <h2 className="mb-4 text-lg font-semibold text-[var(--chalk)] md:text-xl lg:text-2xl">
          기록 목록
        </h2>
        <ExerciseLogList
          logs={logs}
          profileId={profileId}
          completedRouteSeasonDates={completedRouteSeasonDates}
        />
      </section>
      {result && (
        <LogResultFlow
          result={result}
          onClose={() => setResult(null)}
          onRetry={() => {
            setRetry((r) => ({ routeId: result.route.id, key: r.key + 1 }));
            setResult(null);
          }}
        />
      )}
    </>
  );
}
