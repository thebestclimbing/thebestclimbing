"use client";

import Link from "next/link";
import type { ReviewNotice } from "@/lib/gamification/types";
import { Pill, Scene, sceneButton } from "./Scene";
import { StampBadge } from "./StampBadge";

const logHref = (n: ReviewNotice) => `${n.payload.logKind === "outdoor" ? "/exercise/outdoor" : "/exercise"}/${n.payload.logId}`;
const rankLabel = (n: ReviewNotice) => (n.payload.logKind === "outdoor" ? "외벽랭크" : "센터랭크");

function rankText(n: ReviewNotice): string | null {
  const { rankBefore, rankAfter, points } = n.payload;
  if (!points || !rankAfter) return null;
  if (!rankBefore) return `${rankLabel(n)} ${rankAfter}위로 첫 등장!`;
  return rankBefore === rankAfter ? `${rankLabel(n)} ${rankAfter}위 유지` : `${rankLabel(n)} ${rankBefore}위 → ${rankAfter}위`;
}

/** 완등 승인/반려 안내. 여러 건이 쌓였으면 한 화면에 묶어 보여준다. */
export function NoticeScene({ notices, onClose }: { notices: ReviewNotice[]; onClose: () => void }) {
  if (notices.length > 1) {
    const approved = notices.filter((n) => n.kind === "approved");
    const points = approved.reduce((sum, n) => sum + (n.payload.points ?? 0), 0);
    return (
      <Scene
        tone="mint"
        label="완등 인증 결과"
        footer={
          <>
            <Link href="/statistics/ranking" className={sceneButton()} onClick={onClose}>랭킹 보기</Link>
            <button type="button" className={sceneButton("ghost")} onClick={onClose}>닫기</button>
          </>
        }
      >
        <Pill>완등 인증</Pill>
        <h2 className="mt-3 text-2xl font-display text-[var(--chalk)]">인증 결과가 {notices.length}건 있어요</h2>
        {points > 0 && <p className="mt-1 text-4xl font-display text-[var(--primary)]">+{points}점</p>}
        <ul className="mt-5 w-full divide-y divide-[var(--border)] rounded-3xl bg-white px-4 text-left md:px-0">
          {notices.map((n) => (
            <li key={n.id}>
              <Link href={logHref(n)} onClick={onClose} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-[var(--chalk)]">{n.payload.routeName} <span className="font-normal text-[var(--chalk-muted)]">{n.payload.grade}</span></span>
                  {!!n.payload.lostTitles?.length && <span className="block text-xs text-[var(--chalk-muted)]">「{n.payload.lostTitles.join("」, 「")}」 칭호도 빠졌어요</span>}
                </span>
                <span className={`shrink-0 text-sm font-semibold ${n.kind === "approved" ? "text-[var(--primary)]" : "text-[var(--chalk-muted)]"}`}>
                  {n.kind === "rejected" ? "인증 안 됨" : n.payload.points ? `+${n.payload.points}점` : "인증"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Scene>
    );
  }

  const n = notices[0];
  const { payload } = n;
  const approved = n.kind === "approved";
  const stamp = payload.logKind === "indoor" && (
    <div className="my-5 md:mb-1 md:mt-3">
      <StampBadge name={payload.routeName} grade={payload.grade} stampKey={payload.stampKey} count={approved ? payload.stampCount ?? 1 : 0} className="w-44 md:w-[150px]" />
    </div>
  );

  if (!approved) {
    return (
      <Scene
        tone="gray"
        label="완등 인증 결과"
        footer={
          <>
            <Link href={logHref(n)} className={sceneButton()} onClick={onClose}>기록 보기</Link>
            <button type="button" className={sceneButton("ghost")} onClick={onClose}>닫기</button>
          </>
        }
      >
        <Pill>완등 인증</Pill>
        {stamp}
        <h2 className="mt-3 text-2xl font-display text-[var(--chalk)]">{payload.routeName} 완등 인증이<br className="md:hidden" /> 안 됐어요</h2>
        <p className="mt-3 text-sm leading-6 text-[var(--chalk-muted)]">
          {payload.logKind === "indoor" && <>스탬프에서 이번 완등이 빠졌어요.<br className="md:hidden" /> </>}
          기록은 일지에 그대로 있어요.
          {!!payload.lostTitles?.length && <><br />「{payload.lostTitles.join("」, 「")}」 칭호도 함께 빠졌어요.</>}
        </p>
      </Scene>
    );
  }

  const rank = rankText(n);
  return (
    <Scene
      tone="mint"
      label="완등 인증 결과"
      footer={
        <>
          <Link href={payload.logKind === "outdoor" ? "/statistics/outdoor-ranking" : "/statistics/ranking"} className={sceneButton()} onClick={onClose}>랭킹 보기</Link>
          <button type="button" className={sceneButton("ghost")} onClick={onClose}>닫기</button>
        </>
      }
    >
      <Pill>완등 인증</Pill>
      {stamp}
      <h2 className="mt-2 text-sm font-semibold text-[var(--chalk-muted)] md:font-display md:text-[26px] md:font-normal md:leading-9 md:text-[var(--chalk)]">{payload.routeName} 완등 인증!</h2>
      <p className="mt-1 text-4xl font-display text-[var(--chalk)] md:text-[42px] md:leading-[52px] md:text-[var(--primary)]">
        {payload.points ? `+${payload.points}점` : payload.stampCount && payload.stampCount > 1 ? `${payload.stampCount}번째 완등` : "완등 확정"}
      </p>
      {rank && <p className="mt-3 text-sm text-[var(--chalk-muted)] md:text-[18px] md:font-semibold md:text-[var(--chalk)]">{rank}</p>}
    </Scene>
  );
}
