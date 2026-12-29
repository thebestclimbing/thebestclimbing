"use client";

import { useEffect, useState } from "react";
import { StampIcon } from "@/components/gamification/StampBadge";
import { chip, field } from "@/components/ui/kit";
import type { LogRoute } from "./LogForm";

export default function RoutePicker({ noun, unit, routes, showIcon, onPick, onClose }: {
  noun: string;
  unit: string;
  routes: LogRoute[];
  showIcon: boolean;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("전체");
  const groups = ["전체", ...new Set(routes.map((r) => r.group))];
  const word = search.replace(/\s+/g, "").toLowerCase();
  const shown = routes.filter((r) =>
    (group === "전체" || r.group === group) && `${r.name}${r.grade}${r.wall}`.replace(/\s+/g, "").toLowerCase().includes(word));

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", onKey); };
  }, [onClose]);

  // 열리자마자 검색 칸에 커서가 가므로, 휴대폰 키보드가 목록을 가리지 않게 위쪽에 붙인다
  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center bg-[#17251d]/65 p-5 md:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`${noun} 고르기`} onClick={(e) => e.stopPropagation()}
        className="flex h-[552px] max-h-full w-full max-w-[560px] flex-col rounded-[24px] bg-white px-[18px] pt-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[18px] font-semibold text-[var(--chalk)]">{noun} 고르기</h2>
          <button type="button" onClick={onClose} className="px-1 text-[14px] text-[var(--chalk-muted)]">닫기</button>
        </div>
        <input autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`${noun} 이름으로 찾기`} aria-label={`${noun} 이름으로 찾기`}
          onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} className={`${field} shrink-0`} />
        <div className="-mx-[18px] flex shrink-0 gap-1 overflow-x-auto px-[18px] py-3">
          {groups.map((g) => <button key={g} type="button" aria-pressed={g === group} onClick={() => setGroup(g)} className={chip(g === group)}>{g}</button>)}
        </div>
        <ul className="min-h-0 flex-1 divide-y divide-[#e3e9e5] overflow-y-auto pb-3">
          {shown.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => onPick(r.id)} className="flex min-h-[72px] w-full items-center gap-3 py-2 text-left">
                {showIcon && <StampIcon name={r.name} stampKey={r.stampKey} />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-[var(--chalk)]">
                    {r.name}
                    {r.event && <span className="ml-1.5 rounded-md bg-[#fff3cf] px-1.5 py-0.5 text-[11px] text-[#7a5600]">이벤트</span>}
                  </span>
                  <span className="block text-[13px] text-[var(--chalk-muted)]">{!showIcon && `${r.wall} · `}{r.grade} · {r.total}{unit}</span>
                </span>
                {r.done
                  ? <span className="rounded-full bg-[var(--primary-muted)] px-2.5 py-1 text-[12px] font-semibold text-[var(--primary)]">완등</span>
                  : <span className="text-[13px] font-medium text-[var(--primary)]">{r.last == null ? "첫 도전" : `지난번 ${r.last}`}</span>}
              </button>
            </li>
          ))}
          {shown.length === 0 && <li className="py-10 text-center text-[14px] text-[var(--chalk-muted)]">찾는 {noun}가 없어요</li>}
        </ul>
      </div>
    </div>
  );
}
