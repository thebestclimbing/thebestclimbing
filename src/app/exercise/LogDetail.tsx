import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ProgressBar } from "@/components/gamification/Scene";
import { bigCount, button, card } from "@/components/ui/kit";
import { loadClimbLog, logPath, UNIT } from "@/lib/climb-logs";
import { formatMonthDay } from "@/lib/date";
import { countsAsStamp, isFullClimb } from "@/lib/gamification/evaluate";
import type { LogKind } from "@/lib/gamification/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import LogActions from "./LogActions";

const STATUS = { approved: "인증 완료", pending: "기다리는 중", rejected: "인증 안 됨", repeat: "이미 인증받은 코스", none: "-" } as const;

export default async function LogDetail({ kind, id }: { kind: LogKind; id: string }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${logPath(kind, id)}`);
  const log = await loadClimbLog(createAdminClient(), kind, id, user.id);
  if (!log) notFound();

  const mine = log.profileId === user.id;
  const unasked = log.status === "none" && isFullClimb(log.progress, log.total);
  const canRequest = unasked && !log.certifiedAt;
  const rows = [
    ["운동일", formatMonthDay(log.loggedAt)],
    [kind === "outdoor" ? "등반 횟수" : "도전 횟수", `${log.attempts}회`],
    ["왕복 횟수", `${log.roundTrips}회`],
  ];

  return (
    <div className="mx-auto grid max-w-[1080px] gap-4 pb-6 md:grid-cols-2 md:items-start md:gap-x-[30px] md:py-9">
      <section className={`${card} p-[18px] md:p-[22px]`}>
        <h1 className="font-display text-[26px] text-[var(--chalk)]">{log.name}</h1>
        <p className="mt-2 text-[13px] text-[var(--chalk-muted)]">{log.wall} · {log.grade} · {log.total}{UNIT[kind]}</p>
        <div className="mb-3 mt-3 flex items-center justify-between">
          <span className="text-[14px] text-[var(--chalk)]">진행한 {UNIT[kind]}</span>
          <span className={bigCount}>{log.progress}/{log.total}</span>
        </div>
        <ProgressBar value={log.progress} max={log.total} label={`진행한 ${UNIT[kind]}`} />
        <dl className="mt-3 divide-y divide-[#e3e9e5] text-[14px] font-semibold text-[var(--chalk)]">
          {rows.map(([label, value]) => <div key={label} className="flex justify-between py-3"><dt>{label}</dt><dd>{value}</dd></div>)}
          <div className="flex justify-between pt-3">
            <dt>완등 인증</dt>
            <dd className={`text-[13px] font-medium ${countsAsStamp(log.status) ? "text-[var(--primary)]" : "text-[var(--chalk-muted)]"}`}>{canRequest ? "요청 전" : STATUS[unasked ? "repeat" : log.status]}</dd>
          </div>
        </dl>
        {mine && log.status === "rejected" && <p className="mt-3 text-[13px] text-[var(--chalk-muted)]">{log.stacked ? "끝까지 간 기록으로 고쳐 저장하면 인증을 다시 요청해요." : "기록을 고쳐 저장하면 인증을 다시 요청할 수 있어요."}</p>}
      </section>
      <div>
        {log.memo && (
          <section className={`${card} mb-4 p-[18px] md:p-[22px]`}>
            <h2 className="text-[18px] font-semibold text-[var(--chalk)]">메모</h2>
            <p className="mt-3 whitespace-pre-wrap break-words text-[15px] text-[var(--chalk)]">{log.memo}</p>
          </section>
        )}
        {mine && <LogActions kind={kind} id={log.id} approved={log.status === "approved"} canRequest={canRequest} />}
        {kind === "indoor" && <Link href={`/exercise/stamps/${log.routeId}`} className={`${button.ghost} mt-2`}>이 코스 보기</Link>}
      </div>
    </div>
  );
}
