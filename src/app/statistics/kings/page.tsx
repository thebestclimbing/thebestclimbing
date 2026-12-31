import Link from "next/link";
import { MemberFace } from "@/components/gamification/MemberMark";
import { card, chip } from "@/components/ui/kit";
import { getCompletersInRange } from "@/lib/completers";
import { getMonthStartEndKST, getTodayISOKST, getWeekStartEndKST, lastMonths, monthRange } from "@/lib/date";
import { getMemberBadges } from "@/lib/gamification/server";
import { getKings } from "@/lib/kings";
import { createAdminClient } from "@/lib/supabase/admin";
import CompleterList from "./CompleterList";

const heading = "text-[18px] font-semibold text-[var(--chalk)]";

export default async function KingsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { month } = await searchParams;
  const months = lastMonths(3);
  const current = months.includes(month ?? "") ? month! : months[0];
  const thisMonth = current === months[0];
  const range = thisMonth ? getMonthStartEndKST() : monthRange(current);
  const today = getTodayISOKST();

  const admin = createAdminClient();
  const [hold, attendance, clip, monthly, weekly] = await Promise.all([
    getKings(admin, "hold", range),
    getKings(admin, "attendance", range),
    getKings(admin, "clip", range),
    getCompletersInRange(admin, range),
    // 이번 주는 지난달에 걸칠 수 있어 따로 읽는다
    thisMonth ? getCompletersInRange(admin, getWeekStartEndKST()) : [],
  ]);
  const badges = await getMemberBadges(admin, [...new Set([...hold, ...attendance, ...clip].map((k) => k.id).concat([...monthly, ...weekly].map((c) => c.profileId)))]);
  const withFace = (list: typeof monthly) => list.map((c) => ({ ...c, climberType: badges[c.profileId]?.climberType ?? null, look: badges[c.profileId]?.look ?? {} }));

  const kings = [
    { label: "홀드왕", unit: "개", leaders: hold },
    { label: "출석왕", unit: "회", leaders: attendance },
    { label: "외벽왕", unit: "개", leaders: clip },
  ];

  return (
    <div className="mx-auto max-w-[1080px] pb-6 md:py-9">
      <h1 className="mb-5 hidden font-display text-[27px] text-[var(--chalk)] md:block">이달의 기록왕</h1>
      <nav aria-label="월" className="mb-4 flex gap-2">
        {months.map((m) => (
          <Link key={m} href={m === months[0] ? "/statistics/kings" : `/statistics/kings?month=${m}`} replace aria-current={m === current ? "page" : undefined} className={chip(m === current)}>
            {Number(m.slice(5))}월
          </Link>
        ))}
      </nav>
      <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:items-start md:gap-x-[30px]">
        <div className="flex min-w-0 flex-col gap-4">
          {kings.map((k) => (
            <section key={k.label} className={`${card} p-[18px] md:px-[22px]`}>
              <h2 className={heading}>{k.label}</h2>
              {k.leaders.length === 0 ? <p className="mt-3 text-[13px] text-[#4b5a52]">{thisMonth ? "아직 이번 달 기록이 없어요" : "이 달에는 기록이 없어요"}</p> : (
                <ol className="mt-2 divide-y divide-[#e3e9e5]">
                  {k.leaders.map((l) => (
                    <li key={l.id}>
                      <Link href={`/statistics/members/${l.id}`} className="flex h-[67px] items-center gap-3">
                        <span className="w-3.5 shrink-0 font-display text-[21px] text-[var(--chalk)]">{l.rank}</span>
                        <MemberFace type={badges[l.id]?.climberType} look={badges[l.id]?.look} name={l.name} />
                        <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-[var(--chalk)]">{l.name}</span>
                        <span className="shrink-0 text-[15px] font-semibold text-[var(--chalk)]">{l.count.toLocaleString()}{k.unit}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ))}
        </div>
        <CompleterList
          key={current}
          tabs={thisMonth
            ? [
                { key: "today", label: "오늘", empty: "오늘은 아직 완등한 회원이 없어요", rows: withFace(monthly.filter((c) => c.date === today)) },
                { key: "week", label: "이번 주", empty: "이번 주에는 아직 없어요", rows: withFace(weekly) },
                { key: "month", label: "이번 달", empty: "이번 달에는 아직 없어요", rows: withFace(monthly) },
              ]
            : [{ key: current, label: "", empty: "이 달에는 완등한 회원이 없어요", rows: withFace(monthly) }]}
        />
      </div>
    </div>
  );
}
