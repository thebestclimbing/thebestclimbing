"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { LogResultFlow } from "@/components/gamification/LogResultFlow";
import { ProgressBar } from "@/components/gamification/Scene";
import { StampIcon } from "@/components/gamification/StampBadge";
import { button, card, chip, field, fieldLabel, Segmented, Stepper } from "@/components/ui/kit";
import { nextRoundTrips } from "@/lib/exercise-holds";
import type { LogKind, LogResult } from "@/lib/gamification/types";
import { saveLog } from "../actions";
import { DateField } from "../DateField";
import { ProgressField } from "../ProgressField";
import RoutePicker from "./RoutePicker";

export type LogRoute = {
  id: string;
  name: string;
  grade: string;
  total: number;
  stampKey: string | null;
  wall: string;
  /** 코스 고르기의 분류 (실내는 벽, 외벽은 장소) */
  group: string;
  point: number | null;
  /** 지난번 진행 기록. 처음이면 null */
  last: number | null;
  done: boolean;
  /** 참가 중인 이벤트 코스 */
  event: boolean;
};

export default function LogForm({ today, initialKind, initialRouteId, routes, recent }: {
  today: string;
  initialKind: LogKind;
  initialRouteId: string;
  routes: Record<LogKind, LogRoute[]>;
  recent: Record<LogKind, string[]>;
}) {
  const router = useRouter();
  const [kind, setKind] = useState(initialKind);
  const [routeId, setRouteId] = useState(initialRouteId);
  const [progress, setProgress] = useState(0);
  const [attempts, setAttempts] = useState(1);
  const [roundTrips, setRoundTrips] = useState(0);
  const [loggedAt, setLoggedAt] = useState(today);
  const [memo, setMemo] = useState("");
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<LogResult | null>(null);

  const list = routes[kind];
  const route = list.find((r) => r.id === routeId) ?? null;
  const unit = kind === "outdoor" ? "클립" : "홀드";
  const noun = kind === "outdoor" ? "문제" : "코스";
  const recentRoutes = recent[kind].flatMap((id) => list.find((r) => r.id === id) ?? []);

  function changeProgress(n: number) {
    if (route) setRoundTrips(nextRoundTrips(roundTrips, progress, n, route.total));
    setProgress(n);
  }

  function choose(id: string) {
    if (id !== routeId) changeProgress(0);
    setRouteId(id);
    setPicking(false);
    setError("");
  }

  function reset(id: string) {
    setRouteId(id);
    setProgress(0);
    setAttempts(1);
    setRoundTrips(0);
    setMemo("");
    setError("");
    setResult(null);
    window.scrollTo(0, 0);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!route) return setError(`${noun}를 골라 주세요.`);
    if (progress < 1) return setError(`몇 번째 ${unit}까지 갔는지 알려 주세요.`);
    setError("");
    setSaving(true);
    const res = await saveLog(kind, { routeId: route.id, progress, attempts, roundTrips, loggedAt, memo })
      .catch(() => ({ ok: false as const, error: "연결이 끊겼어요. 기록이 저장됐는지 일지에서 확인해 주세요." }));
    setSaving(false);
    if (!res.ok) return setError(res.error);
    setResult(res.result);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-[640px] pb-6 md:py-9">
      <h1 className="mb-6 hidden font-display text-[30px] text-[var(--chalk)] md:block">오늘 뭐 탔어요?</h1>
      <Segmented
        label="기록 종류"
        items={[{ key: "indoor", label: "실내" }, { key: "outdoor", label: "외벽" }]}
        value={kind}
        onChange={(k) => { setKind(k as LogKind); reset(""); }}
      />

      <p className={`${fieldLabel} mt-5`}>{noun}</p>
      <button type="button" aria-haspopup="dialog" onClick={() => setPicking(true)}
        className="flex min-h-[54px] w-full items-center gap-3.5 rounded-[18px] border-2 border-[var(--primary)] bg-white px-4 py-3 text-left">
        {route ? (
          <>
            {kind === "indoor" && <StampIcon name={route.name} stampKey={route.stampKey} />}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[17px] font-semibold text-[var(--chalk)]">{route.name}</span>
              <span className="block truncate text-[13px] text-[var(--chalk-muted)]">
                {[route.wall, route.grade, `${route.total}${unit}`, route.point != null && `${route.point}점`].filter(Boolean).join(" · ")}
              </span>
            </span>
          </>
        ) : <span className="flex-1 text-[15px] text-[#8b9891]">{noun} 고르기</span>}
        <ChevronDown className="h-5 w-5 shrink-0 text-[var(--primary)]" aria-hidden />
      </button>

      {recentRoutes.length > 0 && (
        <div className="mt-4">
          <p className="mb-3 text-[13px] text-[var(--chalk-muted)]">최근에 탄 {noun}</p>
          <div className="flex flex-wrap gap-2">
            {recentRoutes.map((r) => (
              <button key={r.id} type="button" aria-pressed={r.id === routeId} onClick={() => choose(r.id)} className={chip(r.id === routeId)}>{r.name}</button>
            ))}
          </div>
        </div>
      )}

      <div className={`${card} mt-4 p-[18px] md:p-[22px]`}>
        <div className="mb-3 flex items-end justify-between gap-3">
          <span className="text-[15px] font-semibold text-[var(--chalk)]">몇 번째 {unit}까지 갔나요?</span>
          <span className="font-display text-[21px] leading-6 text-[var(--primary)]">{progress}/{route?.total ?? "-"}</span>
        </div>
        <ProgressBar value={progress} max={route?.total ?? 1} label={`진행한 ${unit}`} />
        <ProgressField value={progress} onChange={changeProgress} total={route?.total ?? null} unit={unit} />
        {route?.last != null && <p className="mt-3 text-[13px] text-[var(--chalk-muted)]">지난번에는 {route.last}번째 {unit}까지 갔어요.</p>}
        <div className="mt-4 grid grid-cols-2 gap-x-2.5 gap-y-4 md:grid-cols-3">
          <Stepper label={kind === "outdoor" ? "등반 횟수" : "도전 횟수"} value={attempts} onChange={setAttempts} min={1} />
          <Stepper label="왕복 횟수" value={roundTrips} onChange={setRoundTrips} />
          <DateField value={loggedAt} onChange={setLoggedAt} today={today} />
          <label className="md:col-span-3">
            <span className={fieldLabel}>메모</span>
            <input value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={500} placeholder="선택" className={field} />
          </label>
        </div>
      </div>

      {error && <p role="alert" className="mt-3 text-[14px] text-[#d13438]">{error}</p>}
      <button type="submit" disabled={saving} className={`${button.primary} mt-4 md:mt-5`}>{saving ? "저장 중..." : "저장하기"}</button>

      {picking && <RoutePicker noun={noun} unit={unit} routes={list} showIcon={kind === "indoor"} onPick={choose} onClose={() => setPicking(false)} />}
      {result && <LogResultFlow result={result} homeLink onClose={() => reset("")} onRetry={() => reset(result.route.id)} />}
    </form>
  );
}
