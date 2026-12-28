"use client";

import { useRef } from "react";
import { button } from "@/components/ui/kit";

const NOTICE = [
  ["수집 항목", "이름, 입금자명, 전화번호"],
  ["이용 목적", "일일체험 예약 접수, 예약금 입금 확인, 예약 안내 연락"],
  ["동의 거부", "동의하지 않을 수 있지만, 동의하지 않으면 예약을 접수할 수 없어요."],
];

export function ConsentRow({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <div className="flex items-center justify-between gap-2 text-[14px] text-[var(--chalk)]">
      <label className="flex min-w-0 cursor-pointer items-center gap-2.5 py-1">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 shrink-0 accent-[var(--primary)]" />
        (필수) 예약을 위한 개인정보 수집과 이용
      </label>
      <button type="button" onClick={() => dialog.current?.showModal()} aria-label="개인정보 수집과 이용 내용 보기" className="shrink-0 py-1 text-[13px] text-[var(--chalk-muted)] hover:text-[var(--chalk)]">보기 ›</button>
      <dialog ref={dialog} aria-label="개인정보 수집과 이용" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
        className="m-auto w-[calc(100%-40px)] max-w-[420px] rounded-[24px] bg-white p-0 backdrop:bg-black/50">
        <div className="p-[22px]">
          <h2 className="text-[18px] font-semibold text-[var(--chalk)]">개인정보 수집과 이용</h2>
          <dl className="mt-4 flex flex-col gap-3">
            {NOTICE.map(([label, text]) => (
              <div key={label}><dt className="text-[14px] font-semibold text-[var(--chalk)]">{label}</dt><dd className="mt-1 text-[14px] leading-[1.6] text-[#4b5a52]">{text}</dd></div>
            ))}
          </dl>
          <button type="button" onClick={() => dialog.current?.close()} className={`${button.primary} mt-5`}>확인</button>
        </div>
      </dialog>
    </div>
  );
}
