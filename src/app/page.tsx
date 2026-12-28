"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { HomeHero, primaryButton, softButton, type HomeMe } from "@/components/home/HomeHero";
import {
  ChallengeSection, FirstRoutes, GameBanner, KingsCard, MyRankCard, NewsSection, RankList, StampSection,
  type King, type NewsItem, type RankRow,
} from "@/components/home/HomeSections";
import { shortMonthDay } from "@/lib/date";
import { newLogHref } from "@/lib/new-log-href";

type Notice = { id: string; title: string; created_at: string };
type ActiveEvent = { id: string; title: string };
type Leader = { id: string; name: string; count: number };

const getJson = (url: string) =>
  fetch(url, { cache: "no-store" }).then((res) => (res.ok ? res.json() : null)).catch(() => null);

/** 등반공지, 센터공지, 이벤트를 하나씩. 빈 종류가 있으면 최신 공지로 3개를 채운다. */
function mergeNews(center: Notice[], climbing: Notice[], events: ActiveEvent[]): NewsItem[] {
  const toItem = (tag: string) => (n: Notice) => ({ id: n.id, href: `/notice/${n.id}`, tag, title: n.title, date: shortMonthDay(n.created_at), at: n.created_at });
  const c = center.map(toItem("센터"));
  const m = climbing.map(toItem("등반"));
  const event = events.slice(0, 1).map((e) => ({ id: e.id, href: `/events/${e.id}`, tag: "이벤트", title: e.title, date: "진행 중" }));
  const first = [...m.slice(0, 1), ...c.slice(0, 1)];
  const rest = [...m.slice(1), ...c.slice(1)].sort((a, b) => b.at.localeCompare(a.at));
  const notices = [...first, ...rest].slice(0, 3 - event.length).sort((a, b) => b.at.localeCompare(a.at));
  return [...notices, ...event];
}

const KINGS = [
  { label: "홀드왕", unit: "개", url: "/api/hold-king" },
  { label: "출석왕", unit: "회", url: "/api/attendance-king" },
  { label: "외벽왕", unit: "개", url: "/api/clip-king" },
];

export default function Home() {
  const [me, setMe] = useState<HomeMe>({ status: "loading" });
  const [news, setNews] = useState<NewsItem[] | null>(null);
  const [kings, setKings] = useState<King[] | null>(null);
  const [ranking, setRanking] = useState<RankRow[] | null>(null);

  useEffect(() => {
    let alive = true;
    const set = <T,>(setter: (v: T) => void) => (v: T) => { if (alive) setter(v); };
    getJson("/api/me/home").then((d) =>
      set(setMe)(!d ? { status: "error" } : !d.loggedIn ? { status: "guest" } : d.summary ? { status: "member", summary: d.summary } : { status: "error" })
    );
    Promise.all([getJson("/api/notice/latest"), getJson("/api/events/active")]).then(([n, e]) =>
      set(setNews)(mergeNews(n?.center ?? [], n?.climbing ?? [], e?.events ?? []))
    );
    Promise.all(KINGS.map((k) => getJson(k.url))).then((all) =>
      set(setKings)(KINGS.map((k, i) => ({ ...k, leader: (all[i]?.leaders?.[0] as Leader | undefined) ?? null })))
    );
    getJson("/api/rank-point-leaders?limit=7").then((d) => set(setRanking)(d?.leaders ?? []));
    return () => { alive = false; };
  }, []);

  const summary = me.status === "member" ? me.summary : null;
  const first = summary?.firstRoutes ?? null;
  // 첫 기록 전에는 휴대폰에서 쉬운 코스만 보여준다
  const rest = first ? "hidden md:flex" : "flex";
  const month = `${new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", month: "numeric" }).format(new Date())}월`;

  return (
    <>
      <HomeHero me={me} />
      <div className="relative -mt-6 rounded-t-[28px] bg-[var(--background)] px-5 pb-8 pt-[22px] md:mt-0 md:rounded-none md:px-0 md:pb-16 md:pt-9">
        <div className="mx-auto grid max-w-[1160px] gap-7 md:gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(260px,340px)] lg:gap-6 md:px-5">
          <div className="flex min-w-0 flex-col gap-7 md:gap-8">
            {first && <FirstRoutes routes={first} />}
            {!first && me.status !== "loading" && (
              <div className="flex flex-col gap-[26px] md:hidden">
                {summary?.rank && <MyRankCard rank={summary.rank} />}
                <div className="grid grid-cols-2 gap-2.5">
                  <Link href={summary ? "/attendance?me=1" : "/attendance"} className={softButton}>출석하기</Link>
                  {me.status === "guest"
                    ? <Link href="/login" className={primaryButton}>로그인</Link>
                    : <Link href={newLogHref()} className={primaryButton}>기록하기</Link>}
                </div>
              </div>
            )}
            {me.status === "error" && <p role="alert" className="rounded-2xl bg-white p-4 text-[14px] text-[var(--chalk-muted)]">내 기록을 불러오지 못했어요. 잠시 후 다시 열어주세요.</p>}
            {summary && !first && <ChallengeSection challenges={summary.challenges} />}
            {summary && !first && <StampSection summary={summary} />}
            {/* 휴대폰은 게임 → 소식, PC는 소식 → 게임 순서 */}
            <div className={`${rest} min-w-0 flex-col md:order-last`}><GameBanner /></div>
            <div className={`${rest} min-w-0 flex-col`}><NewsSection items={news ?? []} loading={!news} /></div>
          </div>
          <div className={`${rest} min-w-0 flex-col gap-4`}>
            <RankList rows={ranking ?? []} loading={!ranking} />
            <KingsCard month={month} kings={kings ?? KINGS.map((k) => ({ ...k, leader: null }))} loading={!kings} />
          </div>
        </div>
      </div>
    </>
  );
}
