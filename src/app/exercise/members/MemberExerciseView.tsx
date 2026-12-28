"use client";

import { useRef, useState } from "react";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { EmptyNote } from "@/components/ui/kit";
import { MemberPicker } from "@/components/ui/MemberPicker";
import { getMemberExerciseData, type MemberExerciseData } from "./actions";
import MemberLogList from "./MemberLogList";
import MonthStats from "./MonthStats";

export function MemberExerciseView({ profiles }: { profiles: { id: string; name: string }[] }) {
  const [data, setData] = useState<MemberExerciseData | null>(null);
  const [loading, setLoading] = useState(false);
  // 다른 회원을 이어서 고르면 먼저 부른 결과는 버린다
  const latest = useRef(0);

  async function load(id: string) {
    const call = ++latest.current;
    setLoading(true);
    setData(null);
    const result = await getMemberExerciseData(id).catch(() => ({ ok: false as const, error: "network" }));
    if (call !== latest.current) return;
    setData(result);
    setLoading(false);
  }

  function clear() {
    latest.current++;
    setData(null);
    setLoading(false);
  }

  return (
    <div className="mx-auto max-w-[1080px] pb-6 md:py-9">
      <h1 className="mb-5 hidden font-display text-[27px] text-[var(--chalk)] md:block">회원 운동일지</h1>
      <div className="mb-4 md:max-w-[360px]">
        <MemberPicker members={profiles} onSelect={(m) => load(m.id)} onClear={clear} label="조회할 회원" placeholder="회원 이름을 입력하거나 고르세요" />
      </div>
      {loading ? <div className="flex justify-center py-12"><LoadingSpinner size="md" /></div>
        : data?.ok ? (
          <div className="flex flex-col gap-4">
            <MonthStats key={`stats-${data.profile.id}`} data={data} />
            <section>
              <h2 className="mb-3 mt-2 text-[18px] font-semibold text-[var(--chalk)]">{data.profile.name}님의 기록</h2>
              <MemberLogList key={data.profile.id} logs={data.logs} certDates={data.completedRouteSeasonDates} />
            </section>
          </div>
        ) : <EmptyNote>{data ? "기록을 불러오지 못했어요. 다시 골라 주세요." : "회원을 고르면 운동일지가 나와요"}</EmptyNote>}
    </div>
  );
}
