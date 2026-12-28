"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogResultFlow } from "@/components/gamification/LogResultFlow";
import type { LogResult } from "@/lib/gamification/types";
import { saveLog } from "./actions";
import { ProgressInput } from "./ProgressInput";
import { SubmitButton } from "@/components/SubmitButton";
import { RouteSelect } from "@/components/RouteSelect";

interface RouteRow {
  id: string;
  name: string;
  hold_count: number;
}

interface Initial {
  route_id: string;
  progress_hold_count: number;
  attempt_count: number;
  is_completed?: boolean;
  is_round_trip: boolean;
  round_trip_count: number;
  logged_at: string;
}

export default function ExerciseLogUpdateForm({
  logId,
  routes,
  initial,
}: {
  logId: string;
  routes: RouteRow[];
  initial: Initial;
}) {
  const router = useRouter();
  const [routeId, setRouteId] = useState(initial.route_id);
  const [progressHoldCountStr, setProgressHoldCountStr] = useState(
    String(initial.progress_hold_count)
  );
  const [attemptCountStr, setAttemptCountStr] = useState(String(Math.max(1, initial.attempt_count)));
  const [roundTripCountStr, setRoundTripCountStr] = useState(String(initial.round_trip_count));
  const [loggedAt, setLoggedAt] = useState(initial.logged_at);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [result, setResult] = useState<LogResult | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const res = await saveLog("indoor", {
      logId,
      routeId,
      progress: Number(progressHoldCountStr) || 0,
      attempts: Number(attemptCountStr) || 1,
      roundTrips: Number(roundTripCountStr) || 0,
      loggedAt,
    }).catch(() => ({ ok: false as const, error: "연결이 끊겼어요. 다시 시도해 주세요." }));
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    // 메모처럼 가볍게 고친 경우엔 "아깝다" 화면을 띄우지 않는다
    if (res.result.completed || res.result.achievements.length > 0) setResult(res.result);
    else leave();
  }

  function leave() {
    router.push("/exercise/" + logId);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="card rounded-2xl p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">루트 *</label>
          <RouteSelect
            routes={routes}
            value={routeId}
            onChange={setRouteId}
            onSelectRoute={() => {}}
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
          total={routes.find((r) => r.id === routeId)?.hold_count ?? null}
          unit="홀드"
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
      {result && <LogResultFlow result={result} onClose={leave} />}
    </form>
  );
}
