"use client";

import React, { useMemo, useState } from "react";
import { LogResultFlow } from "@/components/gamification/LogResultFlow";
import type { LogResult } from "@/lib/gamification/types";
import OutdoorExerciseLogAddSection from "./OutdoorExerciseLogAddSection";
import OutdoorExerciseLogList from "./OutdoorExerciseLogList";
import type { GradeDetail, GradeValue, OutdoorLocation, HoldColor } from "@/types/database";

interface OutdoorRouteRow {
  id: string;
  outdoor_location: string;
  wall_type: string;
  grade_value: string;
  grade_detail: string;
  hold_color: string;
  clip_count: number;
}

interface LogItem {
  id: string;
  season_id: string | null;
  progress_clip_count: number;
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
    outdoor_location: OutdoorLocation;
    wall_type: string;
    grade_value: GradeValue;
    grade_detail: GradeDetail;
    hold_color: HoldColor;
    clip_count: number;
  };
}

export default function OutdoorExerciseLogSection({
  profileId,
  routes,
  completedRouteIds,
  logs,
  completedRouteSeasonDates,
  initialRouteId,
  children,
}: {
  profileId: string;
  routes: OutdoorRouteRow[];
  completedRouteIds: string[];
  logs: LogItem[];
  completedRouteSeasonDates: Record<string, string>;
  initialRouteId?: string;
  children?: React.ReactNode;
}) {
  const [result, setResult] = useState<LogResult | null>(null);
  // 다시 도전하면 같은 코스를 고른 채 폼을 새로 연다
  const [retry, setRetry] = useState({ routeId: initialRouteId, key: 0 });

  const lastProgress = useMemo(() => {
    const map: Record<string, number> = {};
    for (const log of logs) if (!(log.route.id in map)) map[log.route.id] = log.progress_clip_count;
    return map;
  }, [logs]);

  return (
    <>
      <OutdoorExerciseLogAddSection
        key={retry.key}
        initialRouteId={retry.routeId}
        lastProgress={lastProgress}
        routes={routes}
        completedRouteIds={completedRouteIds}
        onSaved={setResult}
      />
      {children}
      <section className="mt-8 lg:mt-10">
        <h2 className="mb-4 text-lg font-semibold text-[var(--chalk)] md:text-xl lg:text-2xl">
          기록 목록
        </h2>
        <OutdoorExerciseLogList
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
