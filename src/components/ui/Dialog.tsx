"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

/** 가운데 창. 배경이나 Esc로 닫히고, 닫히면 열었던 버튼으로 초점이 돌아간다. */
export function Dialog({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close.current(); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-[#17251d]/65 p-5 md:items-center" onClick={onClose}>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-full max-w-[440px] flex-col overflow-hidden rounded-[24px] bg-white outline-none md:max-h-[720px]">
        <div className="flex shrink-0 items-center justify-between gap-3 px-[18px] pb-2 pt-[18px] md:px-6 md:pt-6">
          <h2 className="font-display text-[22px] leading-7 text-[var(--chalk)]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="-mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#4b5a52] hover:bg-[#eef1ef]"><X className="h-5 w-5" aria-hidden /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[18px] pb-[18px] md:px-6 md:pb-6">{children}</div>
        {footer && <div className="flex shrink-0 gap-2.5 px-[18px] pb-[18px] md:px-6 md:pb-6">{footer}</div>}
      </div>
    </div>
  );
}
