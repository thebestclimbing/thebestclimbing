"use client";

import { useEffect, type ReactNode } from "react";
import { motion } from "framer-motion";

const BACKGROUNDS = {
  gold: "linear-gradient(#ffe09c, #fff1cf)",
  mint: "linear-gradient(#c8ecd7, #eef8f1)",
  gray: "linear-gradient(#dde5e1, #f2f5f3)",
  wall: "linear-gradient(#8fce74, #5aa950)",
  plain: "#f6f8f7",
} as const;

/** 전체 화면 연출 공통 틀: 위는 그림, 아래는 흰 카드에 버튼 */
export function Scene({ tone, label, children, footer }: {
  tone: keyof typeof BACKGROUNDS;
  label: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);
  return (
    <div className="renewal fixed inset-0 z-[110] flex items-center justify-center bg-black/60 sm:p-6" role="dialog" aria-modal="true" aria-label={label}>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex h-full w-full flex-col overflow-hidden sm:h-auto sm:max-h-full sm:max-w-md sm:rounded-3xl"
        style={{ background: BACKGROUNDS[tone] }}
      >
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-8 text-center sm:min-h-[24rem]">
          {children}
        </div>
        <div className="flex shrink-0 flex-col gap-2.5 rounded-t-3xl bg-white px-5 pt-5 pb-[calc(1.25rem+var(--safe-area-bottom))]">{footer}</div>
      </motion.div>
    </div>
  );
}

export function Pill({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#117c46]">{children}</span>;
}

const BUTTONS = {
  primary: "bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]",
  soft: "bg-[var(--primary-muted)] text-[var(--primary)] hover:brightness-95",
  ghost: "text-[var(--chalk-muted)] hover:text-[var(--chalk)]",
} as const;

export function sceneButton(kind: keyof typeof BUTTONS = "primary") {
  return `inline-flex w-full items-center justify-center rounded-2xl px-4 text-sm font-semibold transition disabled:opacity-50 ${kind === "ghost" ? "py-2" : "py-3.5"} ${BUTTONS[kind]}`;
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className="h-2 w-full overflow-hidden rounded-full bg-[#e3efe7]">
      <div className="h-full rounded-full bg-[#117c46] transition-[width]" style={{ width: `${percent}%` }} />
    </div>
  );
}
