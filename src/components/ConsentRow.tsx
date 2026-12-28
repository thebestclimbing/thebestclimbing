"use client";

import { useRef, type ReactNode } from "react";
import { button } from "@/components/ui/kit";

/** 동의 한 줄. 내용(children)이 있으면 "보기 ›"로 창을 연다. */
export function ConsentRow({ label, title, checked, onChange, bold = false, children }: {
  label: string;
  title?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  bold?: boolean;
  children?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <div className="flex items-center justify-between gap-2 text-[14px] text-[var(--chalk)]">
      <label className={`flex min-w-0 cursor-pointer items-center gap-2.5 py-1 ${bold ? "font-semibold" : ""}`}>
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 shrink-0 accent-[var(--primary)]" />
        {label}
      </label>
      {children && (
        <>
          <button type="button" onClick={() => dialog.current?.showModal()} aria-label={`${title} 내용 보기`} className="shrink-0 py-1 text-[13px] text-[var(--chalk-muted)] hover:text-[var(--chalk)]">보기 ›</button>
          <dialog ref={dialog} aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
            className="m-auto w-[calc(100%-40px)] max-w-[420px] rounded-[24px] bg-white p-0 backdrop:bg-black/50">
            <div className="p-[22px]">
              <h2 className="text-[18px] font-semibold text-[var(--chalk)]">{title}</h2>
              {children}
              <button type="button" onClick={() => dialog.current?.close()} className={`${button.primary} mt-5`}>확인</button>
            </div>
          </dialog>
        </>
      )}
    </div>
  );
}

export function ConsentNotice({ rows }: { rows: readonly (readonly [string, string])[] }) {
  return (
    <dl className="mt-4 flex flex-col gap-3">
      {rows.map(([label, text]) => (
        <div key={label}><dt className="text-[14px] font-semibold text-[var(--chalk)]">{label}</dt><dd className="mt-1 whitespace-pre-line text-[14px] leading-[1.6] text-[#4b5a52]">{text}</dd></div>
      ))}
    </dl>
  );
}
