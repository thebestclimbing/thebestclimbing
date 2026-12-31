"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ChevronDown, UserRound } from "lucide-react";
import { AdminMenu } from "@/components/AdminMenu";
import { Climber, ClimberFace } from "@/components/gamification/Climber";
import { MemberFace, MemberMark } from "@/components/gamification/MemberMark";
import { button, card, EmptyNote, field, fieldLabel, Segmented } from "@/components/ui/kit";
import type { MemberBadge } from "@/lib/gamification/types";
import type { KingLeader } from "@/lib/kings";
import { rankBy, type RankKey } from "@/lib/rank-order";
import type { Season } from "@/lib/rankings";
import type { RankType } from "@/types/database";

type Row = { id: string; name: string; point: number; count: number; badge: MemberBadge | null };
type Ranked = Row & { rank: number };
type Me = Row & { hint: string | null };
type King = { label: string; unit: string; leader: KingLeader | null };

const PAGE_SIZE = 20;
const PATH: Record<RankType, string> = { indoor: "/statistics/ranking", outdoor: "/statistics/outdoor-ranking" };
const TABS = [
  { key: "indoor", label: "센터랭크", href: PATH.indoor },
  { key: "outdoor", label: "외벽랭크", href: PATH.outdoor },
];
const SORTS: { key: RankKey; label: string; unit: string }[] = [
  { key: "point", label: "점수", unit: "점" },
  { key: "count", label: "완등", unit: "개" },
];
const squash = (s: string) => s.replace(/\s+/g, "").toLowerCase();

const STEPS = [
  { place: 1, step: "h-[110px]", climber: "h-[132px]", pose: "wave" },
  { place: 0, step: "h-[148px]", climber: "h-[149px]", pose: "cheer" },
  { place: 2, step: "h-[88px]", climber: "h-[123px]", pose: "cheer" },
] as const;

function Podium({ top, value, href }: { top: Ranked[]; value: (r: Row) => string; href: (id: string) => string }) {
  return (
    <ol className="absolute inset-x-5 bottom-0 flex items-end justify-center gap-2" aria-label="1위부터 3위">
      {STEPS.map(({ place, step, climber, pose }) => {
        const r = top[place];
        if (!r) return <li key={place} aria-hidden className="w-full max-w-[111px]" />;
        return (
          <li key={place} className="w-full min-w-0 max-w-[111px]">
            <Link href={href(r.id)} className="flex flex-col items-center">
              <Climber type={r.badge?.climberType} look={r.badge?.look} pose={pose} className={`${climber} mb-1 w-auto`} />
              <span className={`${step} flex w-full flex-col items-center rounded-t-[20px] bg-white px-2 pt-2.5 text-center`}>
                <span className={`font-display text-[26px] leading-7 ${r.rank === 1 ? "text-[var(--primary)]" : "text-[var(--chalk)]"}`}>{r.rank}</span>
                <span className="mt-1.5 w-full truncate text-[13px] font-medium text-[var(--chalk)]">{r.name}</span>
                <span className="text-[12px] text-[var(--chalk-muted)]">{value(r)}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

const Wall = ({ className }: { className: string }) => (
  <Image src="/gamification/wall.webp" alt="" fill priority unoptimized sizes="(min-width: 768px) 540px, 100vw" className={`object-cover ${className}`} />
);

export default function RankingScreen({ type, seasons, seasonId, rows, me, loggedIn, kings }: {
  type: RankType;
  seasons: Season[];
  seasonId: string;
  rows: Row[];
  me: Me | null;
  loggedIn: boolean;
  kings: King[];
}) {
  const router = useRouter();
  const [moving, startMove] = useTransition();
  const [sort, setSort] = useState<RankKey>("point");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);

  const { unit } = SORTS.find((s) => s.key === sort)!;
  const value = (r: { point: number; count: number }) => `${r[sort].toLocaleString()}${unit}`;
  const href = (id: string) => `/statistics/members/${id}?type=${type}&season=${seasonId}`;
  const ranked = rankBy(rows, sort);
  const top = ranked.slice(0, 3);
  const word = squash(search);
  const found = word ? ranked.filter((r) => squash(r.name).includes(word)) : ranked;
  const shown = found.slice(0, limit);
  const myRank = me && ranked.filter((r) => r[sort] > me[sort]).length + 1;
  const myNote = me && ((sort === "point" && me.hint) || me.badge?.title || `이번 시즌 완등 ${me.count}개`);

  const onSeason = (id: string) => startMove(() => router.push(`${PATH[type]}?season=${id}`));
  const seasonSelect = (id: string, className: string) => (
    <select id={id} aria-label="시즌" value={seasonId} disabled={moving} onChange={(e) => onSeason(e.target.value)} className={className}>
      {seasons.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
    </select>
  );
  const sortSelect = (id: string, className: string) => (
    <select id={id} aria-label="정렬" value={sort} onChange={(e) => setSort(e.target.value as RankKey)} className={className}>
      {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
    </select>
  );
  const chevron = "pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--chalk-muted)]";
  const empty = <p className="absolute inset-x-5 bottom-10 rounded-2xl bg-white/90 p-4 text-center text-[14px] text-[#4b5a52]">이번 시즌 기록이 아직 없어요</p>;

  return (
    <div className="mx-auto max-w-[1080px] md:py-9">
      {/* 휴대폰: 배경 위에 제목, 시즌, 탭, 시상대 */}
      <section className="relative -mx-5 h-[462px] overflow-hidden bg-[#9ed9ae] md:hidden">
        <Wall className="object-[38%_0]" />
        <div className="relative px-5 pt-[18px]">
          <div className="flex h-[58px] items-center justify-between">
            <h1 className="font-display text-[27px] text-[#17251d]">랭킹</h1>
            <div className="flex items-center gap-2.5">
              <AdminMenu align="right" className="rounded-full bg-white py-2 pl-4 pr-3 text-[13px] font-semibold text-[var(--primary)]" />
              {seasonSelect("season-m", "h-[37px] appearance-none rounded-full bg-white px-3.5 text-center text-[13px] font-medium text-[var(--chalk)]")}
              {loggedIn ? (
                <Link href="/member" aria-label="마이" className="rounded-full border-[3px] border-white">
                  {me?.badge?.climberType
                    ? <ClimberFace type={me.badge.climberType} look={me.badge.look} className="block h-9 w-9" />
                    : <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--primary-muted)] text-[var(--primary)]"><UserRound className="h-5 w-5" aria-hidden /></span>}
                </Link>
              ) : <Link href="/login" className="rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-[var(--primary)]">로그인</Link>}
            </div>
          </div>
          <Segmented items={TABS} value={type} label="순위 종류" className="mt-2.5" />
        </div>
        {top.length ? <Podium top={top} value={value} href={href} /> : empty}
      </section>

      <div className="hidden grid-cols-3 items-end gap-4 md:grid">
        <Segmented items={TABS} value={type} label="순위 종류" className="h-[52px]" />
        <div><label htmlFor="season-p" className={fieldLabel}>시즌</label><div className="relative">{seasonSelect("season-p", `${field} appearance-none pr-11`)}<ChevronDown className={chevron} aria-hidden /></div></div>
        <div><label htmlFor="sort-p" className={fieldLabel}>정렬</label><div className="relative">{sortSelect("sort-p", `${field} appearance-none pr-11`)}<ChevronDown className={chevron} aria-hidden /></div></div>
      </div>

      <div className={`mt-5 pb-6 transition md:grid md:grid-cols-2 md:items-start md:gap-x-[30px] md:pb-0 ${moving ? "opacity-50" : ""}`}>
        <div className="hidden min-w-0 flex-col gap-4 md:flex">
          <section className={`${card} p-[22px]`}>
            <div className="relative h-[330px] overflow-hidden rounded-[20px] bg-[#9ed9ae]">
              <Wall className="object-[60%_100%]" />
              {top.length ? <Podium top={top} value={value} href={href} /> : empty}
            </div>
          </section>
          <section className={`${card} px-[22px] pb-3 pt-[22px]`}>
            <h2 className="text-[18px] font-semibold text-[var(--chalk)]"><Link href="/statistics/kings" className="hover:underline">이달의 기록왕</Link></h2>
            <ul className="mt-2 divide-y divide-[#e3e9e5]">
              {kings.map((k) => (
                <li key={k.label} className="flex h-[68px] items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold text-[var(--chalk)]">{k.label}</span>
                    <span className="mt-0.5 block truncate text-[13px] text-[var(--chalk-muted)]">{k.leader?.name ?? "아직 없음"}</span>
                  </span>
                  {k.leader && <span className="shrink-0 text-[15px] font-semibold text-[var(--chalk)]">{k.leader.count.toLocaleString()}{k.unit}</span>}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-3.5">
          {me && (
            <Link href={href(me.id)} className="flex min-h-[84px] items-center gap-3.5 rounded-[24px] bg-[var(--primary)] py-3 pl-3.5 pr-[18px] text-white md:hidden">
              <MemberMark badge={me.badge} name={me.name} size={50} />
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold">나 · {myRank}위</span>
                <span className="mt-0.5 block break-keep text-[13px]">{myNote}</span>
              </span>
              <span className="shrink-0 text-[18px] font-semibold">{value(me)}</span>
            </Link>
          )}
          {rows.length > 0 && (
            <div className="flex gap-2.5 md:hidden">
              <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setLimit(PAGE_SIZE); }} placeholder="회원 이름으로 찾기" aria-label="회원 이름으로 찾기"
                className="h-12 min-w-0 flex-1 rounded-2xl bg-white px-4 text-[14px] text-[var(--chalk)] outline-none placeholder:text-[#8b9891] focus:ring-2 focus:ring-[var(--primary)]" />
              <div className="relative">
                {sortSelect("sort-m", "h-12 appearance-none rounded-2xl bg-white pl-4 pr-10 text-[14px] font-medium text-[var(--chalk)]")}
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--chalk-muted)]" aria-hidden />
              </div>
            </div>
          )}

          {found.length === 0 && word ? <EmptyNote>찾는 회원이 없어요</EmptyNote> : (
            // 휴대폰은 1~3위가 시상대에 있으므로 4위부터 보여준다. 찾을 때는 모두 보여준다
            <ul className={`${card} px-[18px] py-2.5 md:px-[22px] md:py-4 ${!word && shown.length <= 3 ? "max-md:hidden" : ""}`}>
              {me && (
                <li className="hidden md:block">
                  <Link href={href(me.id)} className="flex min-h-[72px] items-center gap-3 py-2">
                    <MemberFace type={me.badge?.climberType} look={me.badge?.look} name={me.name} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-[var(--chalk)]">나 · {myRank}위</span>
                      <span className="mt-0.5 block text-[13px] text-[var(--chalk-muted)]">{myNote}</span>
                    </span>
                    <span className="shrink-0 text-[15px] font-semibold text-[var(--chalk)]">{value(me)}</span>
                  </Link>
                </li>
              )}
              {shown.map((r, i) => (
                <li key={r.id} className={`border-[#e3e9e5] ${i > 0 || me ? "md:border-t" : ""} ${!word && i < 3 ? "hidden md:block" : ""}`}>
                  <Link href={href(r.id)} className="flex h-[67px] items-center gap-3 md:h-[72px]">
                    <span className="min-w-6 shrink-0 font-display text-[21px] text-[var(--chalk-muted)]">{r.rank}</span>
                    <MemberMark badge={r.badge} name={r.name} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold text-[var(--chalk)]">{r.name}</span>
                      {r.badge?.title && <span className="block truncate text-[12px] text-[var(--chalk-muted)] md:text-[13px]">{r.badge.title}</span>}
                    </span>
                    <span className="shrink-0 text-[15px] font-semibold text-[var(--chalk)]">{value(r)}</span>
                  </Link>
                </li>
              ))}
              {rows.length === 0 && <li className="py-6 text-center text-[14px] text-[var(--chalk-muted)]">이번 시즌 기록이 아직 없어요</li>}
            </ul>
          )}
          {found.length > limit && <button type="button" onClick={() => setLimit(limit + PAGE_SIZE)} className={button.soft}>더 보기</button>}
          <Link href="/statistics/kings" className={`${button.soft} md:hidden`}>이달의 기록왕 보기</Link>
        </div>
      </div>
    </div>
  );
}
