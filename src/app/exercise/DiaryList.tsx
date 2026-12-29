"use client";

import { useState } from "react";
import Link from "next/link";
import { StampIcon } from "@/components/gamification/StampBadge";
import { button, card, EmptyNote, field, Tag } from "@/components/ui/kit";
import type { ClimbLog } from "@/lib/climb-logs";
import { formatMonthDay } from "@/lib/date";
import { countsAsStamp } from "@/lib/gamification/evaluate";
import type { LogKind } from "@/lib/gamification/types";

const PAGE_SIZE = 20;
const squash = (s: string) => s.replace(/\s+/g, "").toLowerCase();

/** 휴대폰은 날짜별로 묶고, PC는 그림과 날짜를 한 줄에 보여준다. */
export default function DiaryList({ kind, logs }: { kind: LogKind; logs: ClimbLog[] }) {
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const word = squash(search);
  const found = logs.filter((l) => squash(`${l.name}|${l.loggedAt}|${formatMonthDay(l.loggedAt)}`).includes(word));
  const shown = found.slice(0, limit);
  const base = kind === "outdoor" ? "/exercise/outdoor" : "/exercise";

  return (
    <div>
      <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setLimit(PAGE_SIZE); }}
        placeholder={`${kind === "outdoor" ? "문제" : "코스"} 이름이나 날짜로 찾기`} aria-label="기록 찾기" className={`${field} mb-4`} />
      {shown.length === 0 ? <EmptyNote>찾는 기록이 없어요</EmptyNote> : (
        <ul className={`${card} px-[18px] py-3 md:px-[22px]`}>
          {shown.map((l, i) => {
            const newDay = l.loggedAt !== shown[i - 1]?.loggedAt;
            const result = `${l.progress}/${l.total} · ${l.attempts}회`;
            return (
              <li key={l.id}>
                {newDay && <p className="pb-1 pt-3 text-[13px] text-[var(--chalk-muted)] md:hidden">{formatMonthDay(l.loggedAt)}</p>}
                <Link href={`${base}/${l.id}`}
                  className={`flex items-center gap-3 border-[#e3e9e5] py-3 ${newDay ? "" : "border-t"} ${i > 0 ? "md:border-t" : ""}`}>
                  {kind === "indoor" && <span className="hidden md:block"><StampIcon name={l.name} stampKey={l.stampKey} /></span>}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-[var(--chalk)]">{l.name}</span>
                    <span className="mt-0.5 block text-[13px] text-[var(--chalk-muted)] md:hidden">{l.wall} · {l.grade} · {result}</span>
                    <span className="mt-0.5 hidden text-[13px] text-[var(--chalk-muted)] md:block">{formatMonthDay(l.loggedAt)} · {result}</span>
                  </span>
                  {countsAsStamp(l.status) && <Tag>완등</Tag>}
                  {l.status === "rejected" && <Tag muted>인증 안 됨</Tag>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {found.length > limit && <button type="button" onClick={() => setLimit(limit + PAGE_SIZE)} className={`${button.soft} mt-4`}>더 보기</button>}
    </div>
  );
}
