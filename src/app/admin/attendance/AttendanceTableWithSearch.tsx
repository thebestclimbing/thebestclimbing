"use client";

import { useState } from "react";
import { button, EmptyNote, field, ListCard, ListRow } from "@/components/ui/kit";
import { Pager, usePages } from "@/components/ui/Pager";
import { formatDateTimeKST, getTodayISOKST } from "@/lib/date";

type ProfileRef = { id: string; name: string; phone_tail4: string } | null;
type Row = {
  id: string;
  attended_at: string;
  checked_at: string;
  profile: ProfileRef | ProfileRef[];
};

function getProfile(row: Row): ProfileRef {
  const p = row.profile;
  if (Array.isArray(p)) return p[0] ?? null;
  return p ?? null;
}

export function AttendanceTableWithSearch({ attendances }: { attendances: Row[] }) {
  const [q, setQ] = useState("");
  const [date, setDate] = useState(() => getTodayISOKST());
  const text = q.trim().toLowerCase();
  const filtered = attendances.filter((row) => {
    if (date && row.attended_at !== date) return false;
    const profile = getProfile(row);
    return !text || row.attended_at.includes(text) || profile?.name.toLowerCase().includes(text) || profile?.phone_tail4?.includes(text);
  });
  const { visible, setPage, pager } = usePages(filtered);

  return (
    <>
      <div className="mb-4 grid gap-2.5 md:grid-cols-2">
        <div className="flex gap-2.5">
          <input type="date" aria-label="날짜" value={date} onChange={(e) => { setDate(e.target.value); setPage(1); }} className={field} />
          <button type="button" disabled={!date} onClick={() => { setDate(""); setPage(1); }} className={`${button.soft} w-auto! h-[52px]! shrink-0 whitespace-nowrap px-4 text-[14px]!`}>전체 날짜</button>
        </div>
        <input type="search" aria-label="회원 검색" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="이름이나 전화번호 뒤 4자리" className={field} />
      </div>
      {visible.length === 0 ? <EmptyNote>{date || text ? "찾는 출석이 없어요" : "출석 기록이 없어요"}</EmptyNote> : (
        <ListCard>
          {visible.map((row) => {
            const profile = getProfile(row);
            return (
              <ListRow key={row.id} title={profile?.name ?? "-"} tags={<span className="shrink-0 text-[13px] font-normal text-[var(--chalk-muted)]">{profile?.phone_tail4 ?? "-"}</span>}>
                <span className="text-[13px] text-[var(--chalk-muted)]">{row.attended_at} 출석 · {formatDateTimeKST(row.checked_at)} 체크</span>
              </ListRow>
            );
          })}
        </ListCard>
      )}
      <Pager {...pager} />
    </>
  );
}
