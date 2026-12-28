"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { HomeSummary } from "@/lib/gamification/types";
import { ChallengeBadge } from "./ChallengeBadge";
import { Climber } from "./Climber";
import { ProgressBar } from "./Scene";
import { StampBadge } from "./StampBadge";

/** 홈 상단: 인사하는 내 캐릭터, 도전 중인 챌린지, 최근 스탬프. 로그인하지 않았으면 보이지 않는다. */
export function HomeClimberCard({ initial = null }: { initial?: HomeSummary | null }) {
  const [summary, setSummary] = useState<HomeSummary | null>(initial);
  useEffect(() => {
    if (initial) return;
    let alive = true;
    fetch("/api/me/home", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (alive) setSummary(data?.summary ?? null); })
      .catch(() => {});
    return () => { alive = false; };
  }, [initial]);
  if (!summary) return null;
  const { nextChallenge: challenge, suggestion } = summary;

  return (
    <section className="renewal mb-6" aria-label="내 클라이머">
      <div className="relative flex min-h-52 items-stretch overflow-hidden rounded-3xl bg-gradient-to-br from-[#bfe8cf] to-[#6cc393] pl-5">
        <div className="z-10 flex min-w-0 flex-1 flex-col justify-between gap-4 py-5">
          <p className="break-keep text-xl font-black leading-snug text-[#12291d] md:text-2xl">
            {summary.name}님,<br />
            {summary.collected === 0 ? "첫 완등에 도전해볼까요?" : suggestion ? `오늘은 「${suggestion.name}」에 붙어볼까요?` : "모든 코스를 완등했어요!"}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/member/title" className="rounded-full bg-[#0d5c35] px-3.5 py-1.5 text-xs font-semibold text-white">
              {summary.title ?? "칭호 달기"} ›
            </Link>
            <Link href="/exercise" className="rounded-full bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-[#0d5c35]">기록하기 ›</Link>
          </div>
        </div>
        <Climber type={summary.climberType} pose="wave" className="h-52 w-auto shrink-0 self-end px-3 pt-3" />
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {challenge && (
          <Link href="/exercise/challenges" className="card flex items-center gap-4 p-4">
            <ChallengeBadge badgeKey={challenge.badgeKey} title={challenge.title} achieved className="w-16" />
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-[var(--chalk-muted)]">도전 중인 챌린지</span>
              <span className="block font-semibold text-[var(--chalk)]">{challenge.title}</span>
              <span className="mb-1.5 mt-0.5 flex justify-between text-xs text-[var(--chalk-muted)]">
                <span>{challenge.description}</span>
                <span>{challenge.progress.current}/{challenge.progress.target}</span>
              </span>
              <ProgressBar value={challenge.progress.current} max={challenge.progress.target} label={challenge.title} />
            </span>
          </Link>
        )}
        <Link href="/exercise/stamps" className="card flex flex-col p-4">
          <span className="mb-3 flex justify-between text-sm">
            <span className="font-semibold text-[var(--chalk)]">내 스탬프 {summary.collected}/{summary.total}</span>
            <span className="text-xs font-semibold text-[var(--primary)]">전체 보기</span>
          </span>
          {summary.recentStamps.length === 0 ? (
            <span className="py-3 text-sm text-[var(--chalk-muted)]">코스를 완등하면 여기에 스탬프가 찍혀요.</span>
          ) : (
            <span className="grid grid-cols-3 gap-2">
              {summary.recentStamps.map((s) => (
                <span key={s.routeId} className="flex flex-col items-center gap-1 text-xs font-medium text-[var(--chalk)]">
                  <StampBadge {...s} className="w-16" />
                  {s.name}
                </span>
              ))}
            </span>
          )}
        </Link>
      </div>
    </section>
  );
}
