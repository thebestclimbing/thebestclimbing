import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Climber, ClimberFace } from "@/components/gamification/Climber";
import { ChallengeBadge } from "@/components/gamification/ChallengeBadge";
import { ProgressBar } from "@/components/gamification/Scene";
import { MemberMark } from "@/components/gamification/MemberMark";
import { StampBadge, StampIcon } from "@/components/gamification/StampBadge";
import { useMemberBadge } from "@/components/gamification/member-badges";
import { button, card } from "@/components/ui/kit";
import { newLogHref } from "@/lib/new-log-href";
import type { ChallengeState, HomeRank, HomeSummary } from "@/lib/gamification/types";

export function SectionTitle({ children, href }: { children: ReactNode; href?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-[18px] font-semibold text-[var(--chalk)]">{children}</h2>
      {href && <Link href={href} className="text-[13px] font-medium text-[var(--primary)] hover:underline">전체 보기</Link>}
    </div>
  );
}

/** 아직 기록이 없는 회원의 홈 */
export function FirstRoutes({ routes }: { routes: NonNullable<HomeSummary["firstRoutes"]> }) {
  return (
    <section className="flex flex-col gap-[26px]">
      <div className={`${card} px-[18px] pb-4 pt-[18px]`}>
        <h2 className="mb-2 text-[18px] font-semibold text-[var(--chalk)]">처음이라면 이 코스</h2>
        <ul className="divide-y divide-[#e3e9e5]">
          {routes.map((r) => (
            <li key={r.id}>
              <Link href={newLogHref({ route: r.id })} className="flex items-center gap-3 py-3">
                <StampIcon name={r.name} stampKey={r.stampKey} />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-[var(--chalk)]">{r.name}</span>
                  <span className="block text-[13px] text-[var(--chalk-muted)]">{r.grade} · {r.holds}홀드</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <Link href={newLogHref()} className={button.primary}>첫 기록 남기기</Link>
    </section>
  );
}

export function MyRankCard({ rank }: { rank: HomeRank }) {
  return (
    <Link href="/statistics/ranking" className={`${card} block px-[18px] py-[18px]`}>
      <span className="flex justify-between text-[13px] text-[var(--chalk-muted)]"><span>센터랭크</span><span>내 점수</span></span>
      <span className="mb-3 mt-0.5 flex justify-between font-display text-[26px] leading-8">
        <span className="text-[var(--chalk)]">{rank.rank}위</span>
        <span className="text-[var(--primary)]">{rank.point}점</span>
      </span>
      <ProgressBar value={rank.nextPoint == null ? 1 : rank.point} max={rank.nextPoint ?? 1} label="바로 위 순위까지" />
      <span className="mt-3 block text-[13px] text-[#4b5a52]">{rank.hint}</span>
    </Link>
  );
}

function challengeText(c: ChallengeState) {
  const left = c.progress.target - c.progress.current;
  // 시안: "이번 달 5번 더 출석하면 받아요"
  return c.badgeKey === "b04" ? `이번 달 ${left}번 더 출석하면 받아요` : c.description;
}

export function ChallengeSection({ challenges }: { challenges: ChallengeState[] }) {
  if (challenges.length === 0) return null;
  return (
    <section>
      <SectionTitle href="/exercise/challenges">도전 중인 챌린지</SectionTitle>
      <div className="grid gap-4 md:grid-cols-2">
        {challenges.map((c, i) => (
          <Link key={c.id} href={`/exercise/challenges?open=${c.id}`} className={`${card} items-center gap-4 p-3.5 md:p-[18px] ${i > 0 ? "hidden md:flex" : "flex"}`}>
            <ChallengeBadge badgeKey={c.badgeKey} title={c.title} className="w-[66px] md:w-[84px]" />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-[var(--chalk)] md:text-[17px]">{c.title}</span>
              <span className="mb-2 mt-1.5 block truncate text-[13px] text-[#4b5a52]">{challengeText(c)}</span>
              <ProgressBar value={c.progress.current} max={c.progress.target} label={c.title} />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function StampSection({ summary }: { summary: HomeSummary }) {
  if (summary.stamps.length === 0) return null;
  return (
    <section>
      <SectionTitle href="/exercise/stamps">내 스탬프 {summary.collected}/{summary.total}</SectionTitle>
      <ul className={`${card} grid grid-cols-3 gap-2 px-3 pb-4 pt-5 md:grid-cols-6 md:px-6 md:pb-5`}>
        {summary.stamps.map((s, i) => (
          <li key={s.routeId} className={i > 2 ? "hidden md:block" : ""}>
            <Link href={`/exercise/stamps/${s.routeId}`} className="flex flex-col items-center text-center">
              <StampBadge {...s} className="w-[86px]" />
              <span className={`mt-2 max-w-full truncate text-[14px] font-semibold ${s.count > 0 ? "text-[var(--chalk)]" : "text-[var(--chalk-muted)]"}`}>{s.name}</span>
              <span className="text-[12px] text-[var(--chalk-muted)]">{s.grade}{s.point != null && ` · ${s.point}점`}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function GameBanner() {
  return (
    <section>
      <SectionTitle>센터 게임</SectionTitle>
      <div className="relative h-[168px] overflow-hidden rounded-[24px] bg-[#9ed9ae] md:h-[190px]">
        <div className="absolute inset-y-0 -left-[8%] w-[150%] md:left-auto md:right-0 md:w-[117%]">
          <Image src="/gamification/wall.webp" alt="" fill unoptimized sizes="880px" className="object-cover object-[50%_60%] md:object-[50%_53%]" />
        </div>
        <Climber type="female" pose="cheer" className="absolute bottom-2 right-[72px] h-[128px] w-auto md:bottom-3 md:right-[190px] md:h-[158px]" />
        <Climber type="male" pose="cheer" className="absolute bottom-1.5 right-1 h-[108px] w-auto md:bottom-2 md:right-[50px] md:h-[138px]" />
        <div className="relative px-5 pt-4 md:px-7 md:pt-9">
          <p className="font-display text-[23px] leading-[31px] text-[#17251d] md:text-[27px] md:leading-9">누가 먼저 <br className="md:hidden" />버저를 칠까?</p>
          <p className="mt-1.5 text-[12px] text-[#17251d] md:text-[13px]">스피드 · 마라톤 · 루트 파인딩</p>
          <a href="/games/speed-climbing" target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex h-10 items-center rounded-[14px] bg-[var(--primary)] px-[18px] text-[14px] font-semibold text-white hover:bg-[var(--primary-hover)]">
            게임하기
          </a>
        </div>
      </div>
    </section>
  );
}

export type NewsItem = { id: string; href: string; tag: string; title: string; date: string };

export function NewsSection({ items, loading }: { items: NewsItem[]; loading: boolean }) {
  return (
    <section>
      <SectionTitle href="/notice">공지와 이벤트</SectionTitle>
      <ul className={`${card} px-[18px] py-1.5 md:px-6`}>
        {items.map((n) => (
          <li key={n.id}>
            <Link href={n.href} className="flex h-[51px] items-center gap-2.5">
              <span className="shrink-0 rounded-lg bg-[var(--primary-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--primary)]">{n.tag}</span>
              <span className="min-w-0 flex-1 truncate text-[15px] text-[var(--chalk)]">{n.title}</span>
              <span className="shrink-0 text-[13px] text-[var(--chalk-muted)]">{n.date}</span>
            </Link>
          </li>
        ))}
        {items.length === 0 && <li className="flex h-[51px] items-center text-[14px] text-[var(--chalk-muted)]">{loading ? "불러오는 중..." : "아직 소식이 없어요"}</li>}
      </ul>
    </section>
  );
}

export type King = { label: string; unit: string; leader: { id: string; name: string; count: number } | null };

export function KingsCard({ month, kings, loading }: { month: string; kings: King[]; loading: boolean }) {
  return (
    <section className={`${card} px-[18px] pb-3 pt-5 md:px-[22px] md:pt-6`}>
      <h2 className="mb-2 text-[18px] font-semibold text-[var(--chalk)]"><Link href="/statistics/kings" className="hover:underline">{month}의 기록왕</Link></h2>
      <ul className="divide-y divide-[var(--border)]">
        {kings.map((k) => (
          <li key={k.label} className={`h-[68px] items-center gap-3 ${k.leader ? "flex" : "flex md:hidden"}`}>
            <KingFace id={k.leader?.id} />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-[var(--chalk)]">{k.label}</span>
              <span className="block truncate text-[13px] text-[var(--chalk-muted)]">{k.leader?.name ?? (loading ? "불러오는 중..." : "아직 기록이 없어요")}</span>
            </span>
            {k.leader && <span className="text-[15px] font-semibold text-[var(--chalk)]">{k.leader.count.toLocaleString()}{k.unit}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function KingFace({ id }: { id: string | undefined }) {
  const badge = useMemberBadge(id);
  return badge?.climberType
    ? <ClimberFace type={badge.climberType} look={badge.look} className="h-[42px] w-[42px] md:hidden" />
    : <span aria-hidden className="h-[42px] w-[42px] shrink-0 rounded-full bg-[var(--primary-muted)] md:hidden" />;
}

export type RankRow = { id?: string; rank: number; name: string; point: number };

/** PC 오른쪽 센터랭크 */
export function RankList({ rows, loading }: { rows: RankRow[]; loading: boolean }) {
  return (
    <section className="hidden md:block">
      <SectionTitle href="/statistics/ranking">센터랭크</SectionTitle>
      <ol className={`${card} px-[22px] py-2.5`}>
        {rows.map((r, i) => <RankRowItem key={r.id ?? i} row={r} />)}
        {rows.length === 0 && <li className="flex h-[67px] items-center text-[14px] text-[var(--chalk-muted)]">{loading ? "불러오는 중..." : "이번 시즌 기록이 아직 없어요"}</li>}
      </ol>
    </section>
  );
}

function RankRowItem({ row }: { row: RankRow }) {
  const badge = useMemberBadge(row.id);
  return (
    <li className="flex h-[67px] items-center gap-3">
      <span className="w-5 shrink-0 font-display text-[21px] text-[var(--chalk-muted)]">{row.rank}</span>
      <MemberMark badge={badge} name={row.name} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold text-[var(--chalk)]">{row.id ? <Link href={`/statistics/members/${row.id}`} className="hover:underline">{row.name}</Link> : row.name}</span>
        {badge?.title && <span className="block truncate text-[12px] text-[var(--chalk-muted)]">{badge.title}</span>}
      </span>
      <span className="shrink-0 text-[15px] font-semibold text-[var(--chalk)]">{row.point}점</span>
    </li>
  );
}
