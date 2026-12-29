"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { button, ErrorText, field, fieldLabel } from "@/components/ui/kit";
import { FORMULA_DETAILS, FORMULA_GRADES, formulaPoint, type PointFormula } from "@/lib/season-score";
import { createClient } from "@/lib/supabase/client";

export type FormulaRoute = { id: string; name: string; gradeValue: string; gradeDetail: string; holds: number; point: number };

const digits = (max: number) => (v: string) => v.replace(/\D/g, "").slice(0, max);
const start = (keys: readonly string[], saved?: Record<string, number>) => Object.fromEntries(keys.map((k) => [k, saved ? String(saved[k] ?? 0) : ""]));
const numbers = (values: Record<string, string>) => Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Number(v)]));

/** 실내 시즌의 코스 점수 계산식. 저장하면 DB가 이 시즌에 든 코스를 한 번에 다시 계산한다. */
export default function FormulaButton({ seasonId, formula, routes, started }: {
  seasonId: string;
  formula: PointFormula | null;
  routes: FormulaRoute[];
  /** 이미 시작한 시즌이면 저장 전에 한 번 더 묻는다 */
  started: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [base, setBase] = useState<Record<string, string>>({});
  const [weight, setWeight] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const draft: PointFormula = { base: numbers(base), weight: numbers(weight) };
  const rows = routes.map((r) => ({ ...r, next: formulaPoint(draft, r.gradeValue, r.gradeDetail, r.holds) })).sort((a, b) => a.next - b.next || a.name.localeCompare(b.name, "ko"));

  function show() {
    setBase(start(FORMULA_GRADES, formula?.base));
    setWeight(start(FORMULA_DETAILS, formula?.weight));
    setError("");
    setOpen(true);
  }

  async function save() {
    // 이 시즌에 쓰는 난이도는 빠뜨리지 않게 한다. 쓰지 않는 난이도는 비우면 0
    const missing = FORMULA_GRADES.find((g) => base[g] === "" && routes.some((r) => r.gradeValue === g));
    const missingDetail = FORMULA_DETAILS.find((d) => weight[d] === "" && routes.some((r) => r.gradeDetail === d));
    if (missing) return setError(`${missing} 기본점수를 입력해 주세요.`);
    if (missingDetail) return setError(`${missingDetail} 가중치를 입력해 주세요. 없으면 0을 적어 주세요.`);
    if (Object.values(draft.weight).some((w) => w > 1000)) return setError("가중치는 1000%까지 입력할 수 있어요.");
    setError("");
    if (started && !window.confirm("이미 시작한 시즌이에요. 저장하면 회원들의 점수와 순위도 바뀝니다. 저장할까요?")) return;
    setBusy(true);
    const { data, error: failed } = await createClient().from("rank_seasons").update({ point_formula: draft }).eq("id", seasonId).select("id");
    setBusy(false);
    if (failed || !data?.length) {
      console.error("[formula]", failed);
      return setError("저장하지 못했어요. 다시 해주세요.");
    }
    setOpen(false);
    router.refresh();
  }

  const inputs = (keys: readonly string[], values: Record<string, string>, set: (v: Record<string, string>) => void, unit: string, max: number) => (
    <div className={`grid gap-2 ${keys.length === 5 ? "grid-cols-5" : "grid-cols-4"}`}>
      {keys.map((k) => (
        <label key={k} className="block min-w-0 text-center">
          <span className="mb-1 block text-[13px] text-[var(--chalk-muted)]">{k}</span>
          <input inputMode="numeric" aria-label={`${k} ${unit}`} placeholder="0" value={values[k] ?? ""} onChange={(e) => set({ ...values, [k]: digits(max)(e.target.value) })} className={`${field} px-1! text-center`} />
        </label>
      ))}
    </div>
  );

  return (
    <>
      <button type="button" onClick={show} className={`${button.primary} w-auto! shrink-0 px-6`}>계산식</button>
      {open && (
        <Dialog title="점수 계산식" onClose={() => { if (!busy) setOpen(false); }} footer={<button type="button" onClick={save} disabled={busy} className={button.primary}>{busy ? "저장 중..." : "저장하기"}</button>}>
          <p className="mb-4 text-[13px] leading-5 text-[var(--chalk-muted)]">홀드 수 + 기본점수 + (홀드 수 × 가중치%)</p>
          <p className={fieldLabel}>기본점수</p>
          {inputs(FORMULA_GRADES, base, setBase, "기본점수", 5)}
          <p className={`${fieldLabel} mt-4`}>가중치 (홀드 수의 %)</p>
          {inputs(FORMULA_DETAILS, weight, setWeight, "가중치", 4)}
          <div className="mt-3"><ErrorText>{error}</ErrorText></div>
          <p className={`${fieldLabel} mt-4`}>이 시즌의 코스 점수</p>
          {rows.length === 0 ? <p className="text-[14px] text-[var(--chalk-muted)]">시즌에 넣은 코스가 아직 없어요</p> : (
            <ul className="divide-y divide-[#e3e9e5]">
              {rows.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-2 text-[14px] text-[var(--chalk)]">
                  <span className="min-w-0 flex-1 truncate">{r.name} <span className="text-[13px] text-[var(--chalk-muted)]">{r.gradeValue}{r.gradeDetail} · {r.holds}홀드</span></span>
                  <span className="shrink-0"><span className="text-[var(--chalk-muted)]">{r.point} → </span><b className="font-semibold">{r.next}점</b></span>
                </li>
              ))}
            </ul>
          )}
        </Dialog>
      )}
    </>
  );
}
