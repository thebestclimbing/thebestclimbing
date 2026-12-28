"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { card, Select, smallButton } from "@/components/ui/kit";
import type { MemberExerciseData } from "./actions";

export default function MonthStats({ data }: { data: Extract<MemberExerciseData, { ok: true }> }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const month = new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "long" });
  const week = data.weekSummaries[index];
  const max = Math.max(1, ...(week?.data ?? []).map((d) => d.holds));
  const items = [
    { label: "진행한 홀드", value: data.totalHolds, unit: "개" },
    { label: "평균 홀드", value: data.averageHolds, unit: "개" },
    { label: "하루 최대 홀드", value: data.maxDailyHolds, unit: "개" },
    { label: "진행한 루트", value: data.routeCount, unit: "개" },
    { label: "출석", value: data.attendanceCount, unit: "회" },
  ];

  return (
    <section aria-label={`${month}의 운동량`} className={`${card} p-[18px] md:p-[22px]`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[18px] font-semibold text-[var(--chalk)]">{month}의 운동량</h2>
        {week && <button type="button" onClick={() => setOpen(true)} className={smallButton.soft}>주간 그래프</button>}
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-5">
        {items.map((i) => (
          <div key={i.label}>
            <dt className="text-[13px] text-[var(--chalk-muted)]">{i.label}</dt>
            <dd className="mt-1 font-display text-[24px] leading-7 text-[var(--primary)]">{i.value % 1 ? i.value.toFixed(1) : i.value}<span className="ml-0.5 text-[15px]">{i.unit}</span></dd>
          </div>
        ))}
      </dl>
      {open && week && (
        <Dialog title="한 주 진행 홀드 수" onClose={() => setOpen(false)}>
          <Select aria-label="주 고르기" value={index} onChange={(e) => setIndex(Number(e.target.value))}>
            {data.weekSummaries.map((w, i) => <option key={w.rangeLabel} value={i}>{w.label} ({w.rangeLabel})</option>)}
          </Select>
          <ul className="mt-4 flex h-[210px] items-end gap-2">
            {week.data.map((d) => (
              <li key={d.date} className="flex flex-1 flex-col items-center gap-1 text-[12px] text-[var(--chalk-muted)]">
                <span className="text-[13px] font-semibold text-[var(--chalk)]">{d.holds}</span>
                <span aria-hidden className="w-full rounded-t-lg bg-[var(--primary)]" style={{ height: Math.max(4, (d.holds / max) * 130) }} />
                <span>{d.dayLabel}</span>
                <span className="text-[11px]">{d.shortDate}</span>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </section>
  );
}
