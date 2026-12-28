"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { ListCard, ListRow, smallButton, Tag } from "@/components/ui/kit";

type CompletedMember = {
  memberId: string;
  memberName: string;
  completedAt: string;
};

type TotalMember = {
  memberId: string;
  memberName: string;
  count: number;
  hasCompleted: boolean;
};

export type RouteStat = {
  routeId: string;
  routeName: string;
  grade: string;
  gradeValue: string;
  gradeDetail: string;
  completed: number;
  total: number;
  completedMembers: CompletedMember[];
  totalMembers: TotalMember[];
};

export function RouteCompletionsClient({ stats }: { stats: RouteStat[] }) {
  const [modal, setModal] = useState<{ stat: RouteStat; type: "completed" | "total" } | null>(null);
  const members = modal?.type === "completed"
    ? modal.stat.completedMembers.map((m) => ({ id: m.memberId, name: m.memberName, note: m.completedAt.slice(0, 10), done: false }))
    : modal?.stat.totalMembers.map((m) => ({ id: m.memberId, name: m.memberName, note: `${m.count}회 기록`, done: m.hasCompleted })) ?? [];

  return (
    <>
      <ListCard>
        {stats.map((s) => (
          <ListRow key={s.routeId} title={s.routeName} tags={<span className="shrink-0 text-[12px] font-normal text-[var(--chalk-muted)]">{s.grade}</span>}>
            <button type="button" onClick={() => setModal({ stat: s, type: "completed" })} className={smallButton.soft}>완등 {s.completed}명</button>
            <button type="button" onClick={() => setModal({ stat: s, type: "total" })} className={smallButton.muted}>기록 {s.total}개</button>
          </ListRow>
        ))}
      </ListCard>
      {modal && (
        <Dialog title={`${modal.stat.routeName} ${modal.type === "completed" ? "완등" : "기록"} 회원 ${members.length}명`} onClose={() => setModal(null)}>
          {members.length === 0 ? <p className="py-4 text-center text-[14px] text-[var(--chalk-muted)]">아직 완등한 회원이 없어요</p> : (
            <ul className="divide-y divide-[#e3e9e5]">
              {members.map((m) => (
                <li key={m.id} className="flex h-[52px] items-center gap-2.5 text-[15px] font-semibold text-[var(--chalk)]">
                  <span className="min-w-0 flex-1 truncate">{m.name}</span>{m.done && <Tag>완등</Tag>}
                  <span className="shrink-0 text-[13px] font-normal text-[var(--chalk-muted)]">{m.note}</span>
                </li>
              ))}
            </ul>
          )}
        </Dialog>
      )}
    </>
  );
}
