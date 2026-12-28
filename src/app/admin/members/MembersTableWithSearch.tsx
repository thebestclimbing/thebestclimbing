"use client";

import { useState } from "react";
import { EmptyNote, field, ListCard, ListRow, Tag } from "@/components/ui/kit";
import { Pager, usePages } from "@/components/ui/Pager";
import { MemberActions } from "./MemberActions";
import { formatDateTimeKST } from "@/lib/date";

type ProfileRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  phone_tail4: string;
  membership_start: string | null;
  membership_end: string | null;
  membership_paused?: boolean;
  membership_paused_at: number | null; // YYYYMMDD 정수
  role: string;
  created_at: string;
  latest_checked_at: string | null;
};

/** YYYYMMDD 정수 → 오늘까지 경과 일수 (정지 중일 때만 의미 있음) */
function getPausedDays(ymd: number | null, isPaused: boolean): number | null {
  if (!isPaused || ymd == null) return null;
  const y = Math.floor(ymd / 10000);
  const m = Math.floor((ymd % 10000) / 100) - 1;
  const d = ymd % 100;
  const start = new Date(y, m, d);
  const today = new Date();
  start.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  const diffMs = today.getTime() - start.getTime();
  return Math.floor(diffMs / (24 * 60 * 60 * 1000));
}

/** 잔여일수: 회원권 종료일 - 현재날짜. 종료일 없으면 null, 이미 지났으면 null(표기는 '만료') */
function getRemainingDays(membershipEnd: string | null): number | null {
  if (!membershipEnd) return null;
  const end = new Date(membershipEnd + "T12:00:00");
  const today = new Date();
  end.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  const diffMs = end.getTime() - today.getTime();
  return Math.floor(diffMs / (24 * 60 * 60 * 1000));
}

export function MembersTableWithSearch({ profiles, currentUserId }: { profiles: ProfileRow[]; currentUserId?: string }) {
  const [q, setQ] = useState("");
  const text = q.trim().toLowerCase();
  const { visible, setPage, pager } = usePages(text
    ? profiles.filter((p) => p.name.toLowerCase().includes(text) || (p.email ?? "").toLowerCase().includes(text) || p.phone.includes(text) || p.phone_tail4.includes(text))
    : profiles);

  return (
    <>
      <input type="search" aria-label="회원 검색" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="이름, 전화번호, 이메일로 찾기" className={`${field} mb-4 md:max-w-[360px]`} />
      {visible.length === 0 ? <EmptyNote>{text ? "찾는 회원이 없어요" : "등록된 회원이 없어요"}</EmptyNote> : (
        <ListCard>
          {visible.map((p) => {
            const left = getRemainingDays(p.membership_end);
            const paused = getPausedDays(p.membership_paused_at, p.membership_paused === true);
            return (
              <ListRow key={p.id} title={p.name}
                tags={<>
                  {p.membership_paused ? <Tag muted>정지{paused != null && ` ${paused}일`}</Tag> : <Tag>정상</Tag>}
                  {left != null && (left < 0 ? <span className="shrink-0 text-[13px] text-[#d63b40]">만료</span> : <span className="shrink-0 text-[13px] font-normal text-[var(--chalk-muted)]">{left}일 남음</span>)}
                </>}
                note={<>회원권 {p.membership_start ?? "-"} ~ {p.membership_end ?? "-"}<br />최근 출석 {p.latest_checked_at ? formatDateTimeKST(p.latest_checked_at) : "-"}</>}>
                <MemberActions profile={p} currentUserId={currentUserId} />
              </ListRow>
            );
          })}
        </ListCard>
      )}
      <Pager {...pager} />
    </>
  );
}
