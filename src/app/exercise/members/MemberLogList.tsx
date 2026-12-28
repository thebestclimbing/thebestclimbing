"use client";

import Link from "next/link";
import { useState } from "react";
import { EmptyNote, field, ListCard, ListRow, Tag } from "@/components/ui/kit";
import { Pager, usePages } from "@/components/ui/Pager";
import { formatGrade, WALL_TYPE_LABELS } from "@/types/database";
import type { MemberLogItem } from "./actions";

/** 관리자가 보는 회원의 기록 목록 (읽기 전용) */
export default function MemberLogList({ logs, certDates }: {
  logs: MemberLogItem[];
  /** `${route_id}__${season_id}`별 완등 인증일. 같은 시즌에서 이 날짜 이후 기록에만 '완등 인증됨'을 표시한다. */
  certDates: Record<string, string>;
}) {
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();
  const { visible, setPage, pager } = usePages(q ? logs.filter((l) => l.route.name.toLowerCase().includes(q) || l.logged_at.includes(q)) : logs);

  if (logs.length === 0) return <EmptyNote>아직 기록이 없어요</EmptyNote>;

  function status(log: MemberLogItem) {
    const certDate = certDates[`${log.route.id}__${log.season_id}`];
    if (log.is_completed) return <Tag>완등 인증됨 {log.logged_at}</Tag>;
    if (log.completion_requested) return <Tag muted>인증 대기 중</Tag>;
    if (log.rejected_at) return <Tag muted>인증 안 됨</Tag>;
    return certDate && log.logged_at >= certDate ? <Tag>완등 인증됨 {certDate}</Tag> : null;
  }

  return (
    <>
      <input type="search" aria-label="기록 검색" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="코스 이름이나 날짜로 찾기" className={`${field} mb-4 md:max-w-[360px]`} />
      {visible.length === 0 ? <EmptyNote>검색 결과가 없어요</EmptyNote> : (
        <ListCard>
          {visible.map((log) => (
            <ListRow key={log.id}
              title={<Link href={`/exercise/${log.id}`} className="hover:text-[var(--primary)]">{log.route.name}</Link>}
              tags={<span className="shrink-0 text-[13px] font-normal text-[var(--chalk-muted)]">{WALL_TYPE_LABELS[log.route.wall_type as keyof typeof WALL_TYPE_LABELS] ?? log.route.wall_type} · {formatGrade(log.route.grade_value, log.route.grade_detail)}</span>}
              note={`${log.logged_at} · 홀드 ${log.progress_hold_count}/${log.route.hold_count} · 시도 ${log.attempt_count}회${log.is_round_trip ? ` · 왕복 ${log.round_trip_count}회` : ""}`}
            >{status(log)}</ListRow>
          ))}
        </ListCard>
      )}
      <Pager {...pager} />
    </>
  );
}
