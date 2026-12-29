"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogResultFlow } from "@/components/gamification/LogResultFlow";
import { ProgressBar } from "@/components/gamification/Scene";
import { bigCount, button, card, field, fieldLabel, Stepper } from "@/components/ui/kit";
import type { ClimbLog } from "@/lib/climb-logs";
import { nextRoundTrips } from "@/lib/exercise-holds";
import { isFullClimb } from "@/lib/gamification/evaluate";
import type { LogKind, LogResult } from "@/lib/gamification/types";
import { saveLog, updateMemo } from "./actions";
import { DateField } from "./DateField";
import { ProgressField } from "./ProgressField";

export default function LogEditForm({ kind, log, routes, today }: {
  kind: LogKind;
  log: ClimbLog;
  routes: { id: string; name: string; total: number }[];
  today: string;
}) {
  const router = useRouter();
  const [routeId, setRouteId] = useState(log.routeId);
  const [progress, setProgress] = useState(log.progress);
  const [attempts, setAttempts] = useState(log.attempts);
  const [roundTrips, setRoundTrips] = useState(log.roundTrips);
  const [loggedAt, setLoggedAt] = useState(log.loggedAt);
  const [memo, setMemo] = useState(log.memo ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<LogResult | null>(null);

  const memoOnly = log.status === "approved";
  const total = routes.find((r) => r.id === routeId)?.total ?? log.total;
  const unit = kind === "outdoor" ? "클립" : "홀드";
  const noun = kind === "outdoor" ? "문제" : "코스";

  function changeProgress(n: number) {
    setRoundTrips(nextRoundTrips(roundTrips, progress, n, total));
    setProgress(n);
  }

  function changeRoute(id: string) {
    const back = id === log.routeId;
    changeProgress(0);
    setRouteId(id);
    if (back) {
      setProgress(log.progress);
      setRoundTrips(log.roundTrips);
    }
  }

  function leave() {
    router.back();
    router.refresh();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!memoOnly && progress < 1) return setError(`몇 번째 ${unit}까지 갔는지 알려 주세요.`);
    setError("");
    setSaving(true);
    const offline = () => ({ ok: false as const, error: "연결이 끊겼어요. 다시 시도해 주세요." });
    if (memoOnly) {
      const res = await updateMemo(kind, log.id, memo).catch(offline);
      setSaving(false);
      return res.ok ? leave() : setError(res.error);
    }
    const res = await saveLog(kind, { logId: log.id, routeId, progress, attempts, roundTrips, loggedAt, memo }).catch(offline);
    setSaving(false);
    if (!res.ok) return setError(res.error);
    // 이미 완등이던 기록을 다듬은 것뿐이면 축하 화면을 또 띄우지 않는다. 인증 요청이 남았으면 띄운다
    const wasFull = routeId === log.routeId && isFullClimb(log.progress, log.total);
    const news = (res.result.completed && (!wasFull || res.result.request === "needed")) || res.result.achievements.length > 0;
    if (news) setResult(res.result);
    else leave();
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-[640px] pb-6 md:py-9">
      <h1 className="mb-6 hidden font-display text-[30px] text-[var(--chalk)] md:block">기록 수정</h1>
      {memoOnly ? (
        <p className="mb-4 text-[14px] text-[var(--chalk-muted)]">{log.name} · 인증된 완등 기록은 메모만 고칠 수 있어요.</p>
      ) : (
        <>
          <label className="mb-4 block">
            <span className={fieldLabel}>{noun}</span>
            <select value={routeId} className={field}
              onChange={(e) => changeRoute(e.target.value)}>
              {routes.map((r) => <option key={r.id} value={r.id}>{r.name} ({unit} {r.total})</option>)}
            </select>
          </label>
          <DateField value={loggedAt} onChange={setLoggedAt} today={today} />
          <div className={`${card} my-4 p-[18px]`}>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[14px] text-[var(--chalk)]">진행한 {unit}</span>
              <span className={bigCount}>{progress}/{total}</span>
            </div>
            <ProgressBar value={progress} max={total} label={`진행한 ${unit}`} />
            <ProgressField value={progress} onChange={changeProgress} total={total} unit={unit} />
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Stepper label={kind === "outdoor" ? "등반 횟수" : "도전 횟수"} value={attempts} onChange={setAttempts} min={1} />
              <Stepper label="왕복 횟수" value={roundTrips} onChange={setRoundTrips} />
            </div>
          </div>
        </>
      )}
      <label className="block">
        <span className={fieldLabel}>메모</span>
        <textarea value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={500} rows={3} placeholder="선택" className={`${field} h-auto resize-y py-3`} />
      </label>
      {error && <p role="alert" className="mt-3 text-[14px] text-[#d13438]">{error}</p>}
      <button type="submit" disabled={saving} className={`${button.primary} mt-4`}>{saving ? "저장 중..." : "저장하기"}</button>
      {result && <LogResultFlow result={result} homeLink onClose={leave} />}
    </form>
  );
}
