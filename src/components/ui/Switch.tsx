"use client";

export function Switch({ on, label, disabled, onToggle }: { on: boolean; label: string; disabled?: boolean; onToggle: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onToggle}
      className={`relative h-[30px] w-[52px] shrink-0 rounded-full transition disabled:opacity-60 ${on ? "bg-[var(--primary)]" : "bg-[#cfd6d2]"}`}>
      <span className={`absolute left-[3px] top-[3px] h-[24px] w-[24px] rounded-full bg-white transition-transform ${on ? "translate-x-[22px]" : ""}`} />
    </button>
  );
}
