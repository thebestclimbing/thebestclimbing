"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";
import { motion } from "framer-motion";

const BACKGROUNDS = {
  gold: "linear-gradient(#ffe09c, #fff1cf)",
  mint: "linear-gradient(#c8ecd7, #eef8f1)",
  gray: "linear-gradient(#dde5e1, #f2f5f3)",
  wall: "linear-gradient(#8fce74, #5aa950)",
  plain: "#f6f8f7",
} as const;

/**
 * 전체 화면 연출 공통 틀.
 * 휴대폰: 위는 그림, 아래는 흰 카드에 버튼. PC: 어두운 암벽 배경 위에 흰 카드와 나란한 버튼.
 * wide: PC에서 한 카드 안에 그림(children)은 왼쪽, 글과 버튼(footer)은 오른쪽에 놓는다.
 */
export function Scene({ tone, label, children, footer, wide }: {
  tone: keyof typeof BACKGROUNDS;
  label: string;
  children: ReactNode;
  footer: ReactNode;
  wide?: "lg" | "md";
}) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);
  const plain = tone === "plain";
  const frame = wide
    ? `md:grid md:grid-cols-2 md:gap-10 md:rounded-[24px] md:p-[22px] ${wide === "lg" ? "md:max-w-[1080px]" : "md:max-w-[920px]"}`
    : `md:flex md:flex-col md:gap-5 ${plain ? "md:max-w-[640px]" : "md:max-w-[560px]"}`;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className={`fixed inset-0 z-[110] flex md:block md:overflow-y-auto ${plain ? "bg-[#f5f7f6]" : "bg-black/60 md:top-[84px] md:z-40 md:bg-[linear-gradient(rgba(23,37,29,.6),rgba(23,37,29,.6)),url(/gamification/wall.webp)] md:bg-cover md:bg-center"}`}
    >
      {plain && <div className="hidden h-[84px] bg-white shadow-[0_1px_0_var(--border)] md:block"><p className="mx-auto max-w-[1160px] px-5 font-display text-[27px] leading-[84px] text-[var(--chalk)]">BestClimb</p></div>}
      <div className={`flex w-full md:p-9 ${plain ? "md:items-start" : "md:min-h-full md:items-center"}`}>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className={`mx-auto flex h-full w-full flex-col overflow-hidden [background:var(--scene)] md:h-auto md:overflow-visible ${wide ? "md:[background:#fff]" : "md:[background:none]"} ${frame}`}
          style={{ "--scene": BACKGROUNDS[tone] } as CSSProperties}
        >
          <div className={`relative flex min-h-0 flex-1 flex-col items-center text-center ${wide ? "overflow-hidden pt-10 md:rounded-[20px] md:pt-0" : `justify-center-safe overflow-y-auto px-6 py-8 md:flex-none md:overflow-visible ${plain ? "md:p-0" : "md:rounded-[24px] md:bg-white md:p-[22px]"}`}`}>
            {children}
          </div>
          <div className={`relative flex shrink-0 flex-col gap-2.5 rounded-t-3xl bg-white px-5 pt-5 pb-[calc(1.25rem+var(--safe-area-bottom))] md:flex-row md:flex-wrap md:rounded-none md:p-0 ${wide ? "md:content-center md:*:order-none! md:*:basis-full!" : "md:bg-transparent"}`}>{footer}</div>
        </motion.div>
      </div>
    </div>
  );
}

/** 그림 위의 작은 알림. PC 시안에는 없다 */
export function Pill({ children }: { children: ReactNode }) {
  return <span className="relative z-10 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#117c46] md:hidden">{children}</span>;
}

const BUTTONS = {
  primary: "bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] h-[54px] md:order-2",
  soft: "bg-[var(--primary-muted)] text-[var(--primary)] hover:brightness-95 h-[54px] md:order-1",
  /** 휴대폰에서는 글자만, PC에서는 연한 버튼 */
  ghost: "text-[var(--chalk-muted)] hover:text-[var(--chalk)] h-9 md:h-[54px] md:order-1 md:bg-[var(--primary-muted)] md:text-[var(--primary)]",
} as const;

export function sceneButton(kind: keyof typeof BUTTONS = "primary") {
  return `inline-flex w-full shrink-0 items-center justify-center rounded-2xl px-4 text-[15px] font-semibold transition disabled:opacity-50 md:w-auto md:shrink md:grow md:basis-[45%] ${BUTTONS[kind]}`;
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className="h-2 w-full overflow-hidden rounded-full bg-[#e3efe7]">
      <div className="h-full rounded-full bg-[#117c46] transition-[width]" style={{ width: `${percent}%` }} />
    </div>
  );
}
