"use client";

import { fieldLabel } from "@/components/ui/kit";

/** 서버(saveLog)가 받는 최댓값 */
const MAX = 9999;

/**
 * 진행한 홀드/클립: − 숫자 + 와 "끝까지 갔어요". 숫자는 눌러서 직접 입력할 수도 있다.
 * 코스를 이어서 여러 번 돌기도 하므로 코스 전체 개수를 넘겨 적을 수 있다.
 */
export function ProgressField({ value, onChange, total, unit }: {
  value: number;
  onChange: (value: number) => void;
  /** 코스를 고르기 전이면 null */
  total: number | null;
  unit: string;
}) {
  const set = (n: number) => onChange(Math.max(0, Math.min(MAX, n)));
  const b = "flex h-14 w-[46px] shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-muted)] text-[20px] font-semibold text-[var(--primary)] disabled:opacity-50";
  const off = total == null;
  return (
    <div className="mt-3 flex items-center gap-2">
      <button type="button" className={b} disabled={off} onClick={() => set(value - 1)} aria-label={`${unit} 하나 빼기`}>−</button>
      <input
        type="text"
        inputMode="numeric"
        aria-label={`진행한 ${unit} 수`}
        disabled={off}
        value={value}
        onFocus={(e) => e.target.select()}
        onChange={(e) => set(Number(e.target.value.replace(/\D/g, "")) || 0)}
        className="h-14 w-16 rounded-xl bg-transparent text-center font-display text-[26px] text-[var(--chalk)] outline-none focus:bg-[var(--surface-muted)]"
      />
      <button type="button" className={b} disabled={off} onClick={() => set(value + 1)} aria-label={`${unit} 하나 더하기`}>+</button>
      <button type="button" disabled={off} aria-pressed={!off && value >= total} onClick={() => set(total ?? 0)}
        className="h-[54px] min-w-0 flex-1 rounded-2xl bg-[var(--primary-muted)] text-[15px] font-semibold text-[var(--primary)] hover:brightness-95 disabled:opacity-50">
        끝까지 갔어요
      </button>
    </div>
  );
}

/** 왕복 횟수. 진행한 개수로 자동 계산되므로 고칠 수 없다. */
export function RoundTrips({ value }: { value: number }) {
  return (
    <div>
      <span className={fieldLabel}>왕복 횟수</span>
      <p className="flex h-[52px] items-center justify-center rounded-2xl bg-[var(--surface-muted)] font-display text-[20px] text-[var(--chalk)]" aria-live="polite">{value}</p>
    </div>
  );
}
