import { ChevronDown } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** 리뉴얼 시안의 공통 모양 */
export const card = "rounded-[24px] bg-white shadow-[0_6px_20px_rgba(23,60,38,.07)]";
export const field = "h-[52px] w-full rounded-2xl border border-[#d9e0dc] bg-white px-4 text-[15px] text-[var(--chalk)] outline-none placeholder:text-[#8b9891] focus:border-[var(--primary)]";
export const fieldLabel = "mb-2 block text-[14px] font-semibold text-[var(--chalk)]";

export function Select({ className = "", ...props }: ComponentProps<"select">) {
  return (
    <span className="relative block">
      <select {...props} className={`${field} cursor-pointer appearance-none truncate pr-10 disabled:cursor-default disabled:opacity-60 ${className}`} />
      <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#4b5a52]" aria-hidden />
    </span>
  );
}

const BUTTON = "flex h-[54px] w-full items-center justify-center rounded-2xl text-[15px] font-semibold transition active:scale-[.98] disabled:pointer-events-none disabled:opacity-50";
export const button = {
  primary: `${BUTTON} bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]`,
  soft: `${BUTTON} bg-[var(--primary-muted)] text-[var(--primary)] hover:brightness-95`,
  ghost: `${BUTTON} text-[var(--chalk-muted)] hover:text-[var(--chalk)]`,
  danger: `${BUTTON} bg-[#e5484d] text-white hover:brightness-95`,
};

export const chip = (on: boolean) =>
  `inline-flex h-[37px] shrink-0 items-center whitespace-nowrap rounded-full px-4 text-[13px] font-medium transition ${on ? "bg-[#17251d] text-white" : "bg-white text-[#4b5a52] hover:text-[var(--chalk)]"}`;

const segment = (on: boolean) =>
  `flex h-[42px] flex-1 items-center justify-center rounded-[14px] text-[14px] font-semibold transition ${on ? "bg-white text-[var(--chalk)]" : "text-[var(--chalk-muted)] hover:text-[var(--chalk)]"}`;

type SegmentItem = { key: string; label: string; href?: string };

/** 나란히 놓인 탭. href가 있으면 링크, 없으면 버튼 */
export function Segmented({ items, value, onChange, label, className = "" }: {
  items: SegmentItem[];
  value: string;
  onChange?: (key: string) => void;
  label: string;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={`flex rounded-[18px] bg-[var(--primary-muted)] p-1 ${className}`}>
      {items.map((i) => {
        const on = i.key === value;
        return i.href
          ? <Link key={i.key} href={i.href} aria-current={on ? "page" : undefined} className={segment(on)}>{i.label}</Link>
          : <button key={i.key} type="button" aria-pressed={on} onClick={() => onChange?.(i.key)} className={segment(on)}>{i.label}</button>;
      })}
    </nav>
  );
}

export function Stepper({ label, value, onChange, min = 0, max = 999 }: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}) {
  const b = "flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[11px] bg-[var(--primary-muted)] text-[16px] font-semibold text-[var(--primary)] disabled:opacity-40";
  return (
    <div role="group" aria-label={label}>
      <span className={fieldLabel}>{label}</span>
      <div className="flex h-[52px] items-center justify-between rounded-2xl border border-[#d9e0dc] bg-white px-2">
        <button type="button" className={b} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`${label} 줄이기`}>−</button>
        <span className="font-display text-[20px] text-[var(--chalk)]" aria-live="polite">{value}</span>
        <button type="button" className={b} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`${label} 늘리기`}>+</button>
      </div>
    </div>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className={`${card} p-6 text-center text-[14px] text-[var(--chalk-muted)]`}>{children}</p>;
}

export function Tag({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  return (
    <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold ${muted ? "bg-[#eef1ef] text-[var(--chalk-muted)]" : "bg-[var(--primary-muted)] text-[var(--primary)]"}`}>
      {children}
    </span>
  );
}

/** 이름과 값이 양 끝에 놓인 한 줄 + 진행 막대 위 숫자 */
export const bigCount = "font-display text-[21px] leading-6 text-[var(--primary)]";
