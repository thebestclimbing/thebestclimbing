"use client";

import { useState } from "react";
import { getTodayISOKST } from "@/lib/date";
import type { LogResult } from "@/lib/gamification/types";
import { SubmitButton } from "@/components/SubmitButton";
import { RouteSelect } from "@/components/RouteSelect";
import { saveLog } from "./actions";
import { ProgressInput } from "./ProgressInput";

interface RouteRow {
  id: string;
  wall_type: string;
  grade_value: string;
  grade_detail: string;
  name: string;
  hold_count: number;
}

export default function ExerciseLogForm({
  routes,
  completedRouteIds = [],
  eventRouteIds = [],
  initialRouteId = "",
  lastProgress = {},
  onSaved,
}: {
  routes: RouteRow[];
  completedRouteIds?: string[];
  eventRouteIds?: string[];
  /** 미리 골라 둘 코스 */
  initialRouteId?: string;
  /** 코스별 지난 진행 기록 */
  lastProgress?: Record<string, number>;
  onSaved: (result: LogResult) => void;
}) {
  const [routeId, setRouteId] = useState(initialRouteId);
  const [progressHoldCountStr, setProgressHoldCountStr] = useState("");
  const [attemptCountStr, setAttemptCountStr] = useState("1");
  const [roundTripCountStr, setRoundTripCountStr] = useState("");
  const [loggedAt, setLoggedAt] = useState(
    getTodayISOKST()
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!routeId) {
      setError("루트를 선택해 주세요.");
      return;
    }
    if (progressHoldCountStr.trim() === "") {
      setError("진행한 홀드수를 입력해 주세요.");
      return;
    }
    setError("");
    setLoading(true);
    const res = await saveLog("indoor", {
      routeId,
      progress: Number(progressHoldCountStr),
      attempts: Number(attemptCountStr) || 1,
      roundTrips: Number(roundTripCountStr) || 0,
      loggedAt,
    }).catch(() => ({ ok: false as const, error: "연결이 끊겼어요. 기록이 저장됐는지 목록을 확인해 주세요." }));
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onSaved(res.result);
  }

  const selectedRoute = routes.find((r) => r.id === routeId);
  const isRouteAlreadyCompleted = routeId ? completedRouteIds.includes(routeId) : false;

  return (
    <form onSubmit={handleSubmit} className="card rounded-2xl p-6">
      <h2 className="mb-4 text-lg font-semibold text-[var(--chalk)]">새 기록</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <label className="block text-sm text-[var(--chalk-muted)]">루트 *</label>
            {isRouteAlreadyCompleted && (
              <span className="inline-block rounded border border-[var(--border)] bg-white px-1.5 py-0.5 text-xs font-medium text-green-700 dark:bg-[var(--surface)] dark:border-[var(--border)] dark:text-green-400">
                ✓ 완등 인증됨
              </span>
            )}
          </div>
          <RouteSelect
            routes={routes}
            value={routeId}
            onChange={setRouteId}
            onSelectRoute={() => setProgressHoldCountStr("")}
            eventRouteIds={eventRouteIds}
            required
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">운동일 *</label>
          <input type="date" value={loggedAt} onChange={(e) => setLoggedAt(e.target.value)} required className="input-base" />
        </div>
        <ProgressInput
          value={progressHoldCountStr}
          onChange={setProgressHoldCountStr}
          total={selectedRoute?.hold_count ?? null}
          unit="홀드"
          last={lastProgress[routeId]}
        />
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">등반횟수</label>
          <input type="number" min={1} value={attemptCountStr} onChange={(e) => setAttemptCountStr(e.target.value)} className="input-base" />
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">왕복횟수</label>
          <input
            type="text"
            inputMode="numeric"
            value={roundTripCountStr}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "");
              setRoundTripCountStr(v);
            }}
            placeholder="0"
            className="input-base"
          />
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <div className="mt-4">
        <SubmitButton
          loading={loading}
          loadingLabel="저장 중..."
          className="btn-primary disabled:pointer-events-none"
        >
          저장
        </SubmitButton>
      </div>
    </form>
  );
}
