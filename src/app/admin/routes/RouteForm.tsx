"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CompletionMotion } from "@/components/gamification/CompletionMotion";
import { StampBadge } from "@/components/gamification/StampBadge";
import { button, card, field, fieldLabel, Select } from "@/components/ui/kit";
import { MOTIONS, routeMotion, STAMP_NAMES, stampArt } from "@/lib/gamification/art";
import { createClient } from "@/lib/supabase/client";
import { GRADE_DETAILS, GRADE_VALUES, WALL_TYPE_LABELS } from "@/types/database";
import { climbPoint, formulaPoint } from "@/lib/season-score";
import { AdminFrame } from "../AdminFrame";
import type { FormulaSeason } from "./formula-seasons";

export type RouteInitial = {
  id: string;
  wall_type: string;
  grade_value: string;
  grade_detail: string;
  name: string;
  hold_count: number;
  motion_key: string | null;
  stamp_key: string | null;
};

const GRADES = GRADE_VALUES.flatMap((value) => GRADE_DETAILS.map((detail) => ({ value, detail, label: `${value}${detail}` })));

/** 코스 등록과 수정. 모션과 스탬프를 비워 두면 코스 이름이 같은 그림을 자동으로 쓴다. */
export default function RouteForm({ route, seasons }: { route?: RouteInitial; seasons: FormulaSeason[] }) {
  const router = useRouter();
  const [name, setName] = useState(route?.name ?? "");
  const [wall, setWall] = useState(route?.wall_type ?? "vertical");
  const [grade, setGrade] = useState(route ? `${route.grade_value}${route.grade_detail}` : "10a");
  const [holds, setHolds] = useState(route ? String(route.hold_count) : "");
  const [motionKey, setMotionKey] = useState(route?.motion_key ?? "");
  const [stampKey, setStampKey] = useState(route?.stamp_key ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const title = route ? "코스 수정" : "코스 등록";
  const motion = routeMotion(motionKey, name);
  const chosen = GRADES.find((g) => g.label === grade);
  const digits = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => set(e.target.value.replace(/\D/g, "").slice(0, 4));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const picked = chosen;
    const problem = !name.trim() ? "코스 이름을 입력해 주세요." : !picked ? "난이도를 골라 주세요." : Number(holds) < 1 ? "홀드 수를 입력해 주세요." : "";
    setError(problem);
    if (problem || !picked) return;
    setBusy(true);
    const values = {
      name: name.trim(), wall_type: wall, grade_value: picked.value, grade_detail: picked.detail, hold_count: Number(holds),
      motion_key: motionKey || null, stamp_key: stampKey || null,
    };
    const table = createClient().from("routes");
    // RLS로 막히면 오류 없이 0건이 되므로 저장된 행을 돌려받아 확인한다
    const { data, error: failed } = await (route ? table.update(values).eq("id", route.id) : table.insert(values)).select("id");
    if (failed || !data?.length) {
      console.error("[routes]", failed);
      setBusy(false);
      return setError("저장하지 못했어요. 다시 해주세요.");
    }
    router.push("/admin/routes");
    router.refresh();
  }

  const preview = (
    <aside aria-label="미리보기" className="grid gap-4">
      <CompletionMotion key={motion.label} motionKey={motionKey} routeName={name} climberType="male" className="h-[320px] rounded-[20px] xl:h-[420px]" />
      <div className={`${card} flex items-center gap-4 px-[18px] py-4`}>
        <StampBadge name={name || "?"} grade={grade} stampKey={stampKey || null} count={1} className="w-[72px]" />
        <p className="text-[14px] text-[var(--chalk-muted)]">완등하면 받는 스탬프</p>
      </div>
    </aside>
  );

  return (
    <AdminFrame current="routes" side={preview}>
      <h1 className="mb-4 font-display text-[28px] leading-9 text-[var(--chalk)]">{title}</h1>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4 md:gap-3">
        <div className="grid grid-cols-2 gap-2.5">
          <label className="block min-w-0"><span className={fieldLabel}>코스 이름</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className={field} /></label>
          <label className="block min-w-0"><span className={fieldLabel}>벽</span>
            <Select value={wall} onChange={(e) => setWall(e.target.value)}>{Object.entries(WALL_TYPE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <label className="block min-w-0"><span className={fieldLabel}>난이도</span>
            <Select value={grade} onChange={(e) => setGrade(e.target.value)}>{GRADES.map((g) => <option key={g.label}>{g.label}</option>)}</Select>
          </label>
          <label className="block min-w-0"><span className={fieldLabel}>홀드 수</span><input inputMode="numeric" value={holds} onChange={digits(setHolds)} className={field} /></label>
        </div>
        <section className={`${card} px-[18px] py-4 md:px-[22px]`} aria-live="polite">
          <h2 className="text-[18px] font-semibold text-[var(--chalk)]">코스 점수</h2>
          {seasons.length === 0 ? <p className="mt-1.5 text-[13px] text-[var(--chalk-muted)]">점수는 관리자 → 시즌에서 정해요.</p> : (
            <>
              {!chosen || Number(holds) < 1 ? <p className="mt-1.5 text-[13px] text-[var(--chalk-muted)]">홀드 수를 입력하면 점수를 계산해 드려요.</p>
                : seasons.map((s) => <ScoreBreakdown key={s.id} season={s} value={chosen.value} detail={chosen.detail} holds={Number(holds)} />)}
              <p className="mt-2 text-[13px] text-[var(--chalk-muted)]">시즌에 넣은 코스만 랭킹에 반영돼요.</p>
            </>
          )}
        </section>
        <section className={`${card} p-[18px] md:p-[22px]`}>
          <h2 className="mb-3 text-[18px] font-semibold text-[var(--chalk)]">코스와 모션 연결</h2>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block min-w-0"><span className={fieldLabel}>완등 모션</span>
              <Select value={motionKey} onChange={(e) => setMotionKey(e.target.value)}>
                <option value="">자동 ({routeMotion("", name).label})</option>
                {Object.entries(MOTIONS).map(([key, m]) => <option key={key} value={key}>{m.label}</option>)}
              </Select>
            </label>
            <label className="block min-w-0"><span className={fieldLabel}>스탬프 그림</span>
              <Select value={stampKey} onChange={(e) => setStampKey(e.target.value)}>
                <option value="">자동 ({stampArt("", name) ? "이름이 같은 그림" : "글자"})</option>
                {Object.entries(STAMP_NAMES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </Select>
            </label>
          </div>
          <p className="mt-3.5 text-[13px] text-[var(--chalk-muted)]">전용 모션이 없으면 「기본 모션」이 선택됩니다.</p>
        </section>
        {error && <p role="alert" className="text-[13px] text-[#d63b40]">{error}</p>}
        <button type="submit" disabled={busy} className={button.primary}>{busy ? "저장 중..." : "저장하기"}</button>
        <Link href="/admin/routes" className={button.ghost}>목록으로</Link>
      </form>
    </AdminFrame>
  );
}

/** 계산식을 항목별로 풀어서 보여준다. */
function ScoreBreakdown({ season, value, detail, holds }: { season: FormulaSeason; value: string; detail: string; holds: number }) {
  const base = season.formula.base[value] ?? 0;
  const percent = season.formula.weight[detail] ?? 0;
  const total = formulaPoint(season.formula, value, detail, holds);
  const rows = [
    ["홀드 수", `${holds}개, 1개에 1점`, holds],
    ["기본점수", `난이도 ${value}`, base],
    ["가중치", `난이도 ${detail}, 홀드 수의 ${percent}%`, total - holds - base],
  ] as const;
  return (
    <div className="mt-3">
      <p className="text-[13px] font-semibold text-[var(--primary)]">{season.label} 시즌</p>
      <dl className="mt-1 text-[14px] text-[var(--chalk)]">
        {rows.map(([label, note, point], i) => (
          <div key={label} className="flex items-center justify-between gap-3 border-b border-[#e3e9e5] py-2.5">
            <dt>{label} <span className="ml-1 text-[13px] text-[var(--chalk-muted)]">{note}</span></dt>
            <dd className="shrink-0">{i > 0 && "+ "}{point.toLocaleString()}점</dd>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3 py-3 font-semibold">
          <dt>합계</dt>
          <dd className="font-display text-[24px] leading-7 text-[var(--primary)]">{total.toLocaleString()}점</dd>
        </div>
      </dl>
      <div className="rounded-2xl bg-[var(--primary-muted)] px-4 py-3 text-[13px] leading-6 text-[var(--chalk)]">
        <p className="font-semibold">완등을 인증받을 때마다 회원이 받는 점수</p>
        {[0, 1, 2].map((trips) => (
          <p key={trips} className="flex justify-between gap-3">
            <span>{trips ? `왕복 ${trips}회 (${(holds * trips * 2).toLocaleString()}개부터)` : `끝까지 (${holds.toLocaleString()}개부터)`}</span>
            <span>{climbPoint(total, trips, true).toLocaleString()}점</span>
          </p>
        ))}
      </div>
    </div>
  );
}
