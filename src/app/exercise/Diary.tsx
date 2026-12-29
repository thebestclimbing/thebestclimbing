import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { button, card, chip } from "@/components/ui/kit";
import { loadClimbLogs, logPath, UNIT, type ClimbLog } from "@/lib/climb-logs";
import { getMonthStartEndKST } from "@/lib/date";
import { effectiveProgressCount } from "@/lib/exercise-holds";
import type { LogKind } from "@/lib/gamification/types";
import { newLogHref } from "@/lib/new-log-href";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import DiaryList from "./DiaryList";
import ExerciseTabs from "./ExerciseTabs";

const DAYS = ["월", "화", "수", "목", "금", "토", "일"];

/** 이번 달 합계. 왕복한 기록은 왕복한 만큼 더한다. */
function summarize(logs: ClimbLog[], start: string, end: string) {
  const month = logs.filter((l) => l.loggedAt >= start && l.loggedAt <= end);
  const byDay = DAYS.map(() => 0);
  for (const l of month) byDay[(new Date(`${l.loggedAt}T00:00:00Z`).getUTCDay() + 6) % 7] += effectiveProgressCount(l.progress, l.roundTrips, l.total);
  return { byDay, total: byDay.reduce((a, b) => a + b, 0), routes: new Set(month.map((l) => l.routeId)).size };
}

function DayChart({ values, unit }: { values: number[]; unit: string }) {
  const max = Math.max(1, ...values);
  return (
    <ul aria-label={`요일별 진행한 ${unit}`} className="mt-6 grid grid-cols-7">
      {values.map((v, i) => (
        <li key={DAYS[i]} className="flex flex-col items-center">
          <span className="flex h-[90px] items-end">
            <span className={`w-[22px] rounded-[6px] ${v ? "bg-[var(--primary)]" : "bg-[var(--primary-muted)]"}`} style={{ height: v ? Math.max(10, (v / max) * 90) : 6 }} />
          </span>
          <span className="mt-1.5 text-[12px] text-[#4b5a52]">{DAYS[i]}<span className="sr-only">요일 {v}개</span></span>
        </li>
      ))}
    </ul>
  );
}

export default async function Diary({ kind }: { kind: LogKind }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${logPath(kind)}`);

  const admin = createAdminClient();
  const { start, end } = getMonthStartEndKST();
  const [logs, attendance] = await Promise.all([
    loadClimbLogs(admin, kind, user.id),
    kind === "indoor"
      ? admin.from("attendances").select("id", { count: "exact", head: true }).eq("profile_id", user.id).gte("attended_at", start).lte("attended_at", end)
      : null,
  ]);
  const { byDay, total, routes } = summarize(logs, start, end);
  const outdoor = kind === "outdoor";
  const stats = [
    [`진행한 ${UNIT[kind]}`, `${total}개`],
    [outdoor ? "도전한 문제" : "도전한 코스", `${routes}개`],
    ...(attendance ? [["출석", `${attendance.count ?? 0}회`]] : []),
  ];

  return (
    <div className="mx-auto max-w-[1080px] pb-6 md:py-9">
      <ExerciseTabs current="log" />
      <div className="grid gap-4 md:grid-cols-2 md:items-start md:gap-x-[30px]">
        <div>
          <nav aria-label="기록 종류" className="mb-4 flex gap-2">
            <Link href="/exercise" aria-current={outdoor ? undefined : "page"} className={chip(!outdoor)}>실내</Link>
            <Link href="/exercise/outdoor" aria-current={outdoor ? "page" : undefined} className={chip(outdoor)}>외벽</Link>
          </nav>
          <section className={`${card} p-[18px] md:p-[22px]`}>
            <h2 className="text-[18px] font-semibold text-[var(--chalk)]">{Number(start.slice(5, 7))}월</h2>
            <dl className={`mt-3 grid ${outdoor ? "grid-cols-2" : "grid-cols-3"}`}>
              {stats.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[13px] text-[var(--chalk-muted)]">{label}</dt>
                  <dd className="mt-1 font-display text-[26px] leading-8 text-[var(--chalk)]">{value}</dd>
                </div>
              ))}
            </dl>
            {(!outdoor || total > 0) && <DayChart values={byDay} unit={UNIT[kind]} />}
          </section>
        </div>
        {logs.length > 0 ? <DiaryList kind={kind} logs={logs} /> : (
          <div>
            <section className={`${card} p-[18px] text-center`}>
              <span className="relative block h-[120px] overflow-hidden rounded-[18px] md:h-[170px]">
                <Image src="/gamification/wall.webp" alt="" fill unoptimized sizes="520px" className="object-cover object-[50%_53%]" />
                <Image src="/gamification/climber/female-cheer.webp" alt="" width={339} height={477} unoptimized className="absolute bottom-1 left-1/2 h-[92%] w-auto -translate-x-1/2" />
              </span>
              <h2 className="mt-4 text-[18px] font-semibold text-[var(--chalk)]">아직 {outdoor ? "외벽 " : ""}기록이 없어요</h2>
              <p className="mt-2 text-[14px] text-[var(--chalk-muted)]">{outdoor ? "첫 외벽왕에 도전해보세요" : "첫 코스에 도전해보세요"}</p>
            </section>
            <Link href={newLogHref(outdoor ? { kind: "outdoor" } : {})} className={`${button.primary} mt-4`}>기록하기</Link>
          </div>
        )}
      </div>
    </div>
  );
}
