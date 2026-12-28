"use client";

/** 진행한 홀드/클립 수: − / + 와 "끝까지 갔어요" */
export function ProgressInput({ value, onChange, total, unit, last }: {
  value: string;
  onChange: (value: string) => void;
  /** 코스를 고르기 전이면 null */
  total: number | null;
  unit: "홀드" | "클립";
  /** 이 코스의 지난 기록 */
  last?: number | null;
}) {
  const current = parseInt(value, 10) || 0;
  const step = (diff: number) => onChange(String(Math.max(0, total == null ? current + diff : Math.min(total, current + diff))));
  const full = total != null && total > 0 && current >= total;
  const button = "h-11 w-11 shrink-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-lg text-[var(--chalk)] hover:bg-[var(--surface-muted)]";
  return (
    <div>
      <label htmlFor="log-progress" className="mb-1 block text-sm text-[var(--chalk-muted)]">
        진행한 {unit}수{total != null && ` (전체 ${total})`}
      </label>
      <div className="flex items-center gap-2">
        <button type="button" className={button} onClick={() => step(-1)} aria-label={`${unit} 하나 빼기`}>−</button>
        <input
          id="log-progress"
          type="text"
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
          placeholder="0"
          className="input-base text-center"
        />
        <button type="button" className={button} onClick={() => step(1)} aria-label={`${unit} 하나 더하기`}>+</button>
      </div>
      {total != null && (
        <button
          type="button"
          aria-pressed={full}
          onClick={() => onChange(String(total))}
          className={`mt-2 w-full rounded-xl py-2.5 text-sm font-semibold transition ${full ? "bg-[var(--primary)] text-white" : "bg-[var(--primary-muted)] text-[var(--primary)]"}`}
        >
          끝까지 갔어요
        </button>
      )}
      {last != null && <p className="mt-1.5 text-xs text-[var(--chalk-muted)]">지난번에는 {last}번째 {unit}까지 갔어요</p>}
    </div>
  );
}
