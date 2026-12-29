import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { MemberAvatar, MemberTitle } from "@/components/gamification/MemberBadge";
import { ProgressBar } from "@/components/gamification/Scene";
import { StampBadge } from "@/components/gamification/StampBadge";
import { bigCount, button, card, Tag } from "@/components/ui/kit";
import { isStacked, type SeasonRule } from "@/lib/climb-logs";
import { formatMonthDay } from "@/lib/date";
import { countsAsStamp, isFullClimb, logStatus, markRepeats } from "@/lib/gamification/evaluate";
import { fetchAll, gradeOf, loadRoutes, seasonPoints } from "@/lib/gamification/server";
import { newLogHref } from "@/lib/new-log-href";
import { WALL_TYPE_LABELS } from "@/types/database";
import type { ClimberType, WallType } from "@/types/database";
import MotionReplay from "./MotionReplay";

type Row = {
  id: string;
  profile_id: string;
  season_id: string | null;
  progress_hold_count: number;
  attempt_count: number;
  is_completed: boolean;
  completion_requested: boolean;
  rejected_at: string | null;
  logged_at: string;
  profile: { name: string } | { name: string }[] | null;
  season: SeasonRule;
};

const box = `${card} p-[18px] md:p-[22px]`;
const heading = "text-[18px] font-semibold text-[var(--chalk)]";

export default async function StampDetailPage({ params }: { params: Promise<{ routeId: string }> }) {
  const { routeId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/exercise/stamps/${routeId}`);

  const admin = createAdminClient();
  const route = (await loadRoutes(admin)).find((r) => r.id === routeId);
  if (!route) notFound();
  const [rows, points, { data: me }] = await Promise.all([
    fetchAll<Row>((a, b) =>
      admin
        .from("exercise_logs")
        .select("id, profile_id, season_id, progress_hold_count, attempt_count, is_completed, completion_requested, rejected_at, logged_at, profile:profiles(name), season:rank_seasons(stack_points)")
        .eq("route_id", routeId)
        .order("logged_at", { ascending: false })
        .order("id")
        .range(a, b)
    ),
    seasonPoints(admin, "indoor"),
    admin.from("profiles").select("climber_type").eq("id", user.id).single(),
  ]);

  const held = (r: Row) => Math.min(r.progress_hold_count, route.hold_count);
  const mine = markRepeats(
    rows.filter((r) => r.profile_id === user.id).map((r) => ({ ...r, routeId, seasonId: r.season_id, stacked: isStacked(r.season), loggedAt: r.logged_at, status: logStatus(r) })),
    (r) => isFullClimb(r.progress_hold_count, route.hold_count)
  );
  const done = mine.some((r) => countsAsStamp(r.status));
  const best = Math.max(0, ...mine.map(held));
  const average = rows.length ? Math.round(rows.reduce((s, r) => s + held(r), 0) / rows.length) : 0;
  const point = points.get(route.id);

  // 다른 회원에게는 센터가 인증한 완등만 보여준다. 여러 번 완등했으면 첫 완등일
  const finishers = new Map<string, { name: string; date: string }>();
  for (const r of rows) {
    if (!r.is_completed) continue;
    const profile = Array.isArray(r.profile) ? r.profile[0] : r.profile;
    finishers.delete(r.profile_id);
    finishers.set(r.profile_id, { name: profile?.name ?? "-", date: r.logged_at });
  }

  const visual = (
    <section className={box}>
      {done ? (
        <MotionReplay motionKey={route.motion_key} routeName={route.name} climberType={(me?.climber_type as ClimberType | null) ?? null} />
      ) : (
        <div className="flex flex-col items-center py-3 text-center">
          <StampBadge name={route.name} grade={gradeOf(route)} stampKey={route.stamp_key} className="w-[148px]" />
          <p className="mt-5 text-[15px] text-[#4b5a52]">완등하면 스탬프와 모션이 열려요</p>
        </div>
      )}
    </section>
  );
  const info = (
    <section className="rounded-[24px] bg-white p-[18px] shadow-[0_6px_20px_rgba(23,60,38,.07)] md:bg-transparent md:p-0 md:shadow-none">
      <h1 className="font-display text-[26px] text-[var(--chalk)]">{route.name}</h1>
      <p className="mt-2 text-[13px] text-[var(--chalk-muted)]">
        {[WALL_TYPE_LABELS[route.wall_type as WallType] ?? route.wall_type, gradeOf(route), `${route.hold_count}홀드`, point != null && `${point}점`].filter(Boolean).join(" · ")}
      </p>
      {route.archived_at && <p className="mt-2 text-[13px] text-[var(--chalk-muted)]">지금은 벽에 없는 코스예요. 스탬프는 그대로 남아요.</p>}
      {done && (
        <dl className="mt-3 grid grid-cols-3 md:gap-2.5">
          {[["완등한 회원", `${finishers.size}명`], ["평균 홀드", `${average}개`], ["기록 수", `${rows.length}건`]].map(([label, value]) => (
            <div key={label} className="md:rounded-[24px] md:bg-white md:p-[22px] md:shadow-[0_6px_20px_rgba(23,60,38,.07)]">
              <dt className="text-[13px] text-[var(--chalk-muted)]">{label}</dt>
              <dd className="mt-1.5 text-[18px] font-semibold text-[var(--chalk)]">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mb-3 mt-4 flex items-center justify-between">
        <span className="text-[14px] text-[var(--chalk)]">내 최고 기록</span>
        <span className={bigCount}>{best}/{route.hold_count}</span>
      </div>
      <ProgressBar value={best} max={route.hold_count} label="내 최고 기록" />
      {!done && <p className="mt-3 text-[13px] text-[var(--chalk-muted)] md:hidden">{route.hold_count - best}개 남았어요</p>}
    </section>
  );
  const days = (
    <section className={box}>
      <h2 className={heading}>내가 도전한 날</h2>
      {mine.length === 0 ? <p className="mt-3 text-[14px] text-[var(--chalk-muted)]">아직 도전한 기록이 없어요</p> : (
        <ul className="mt-2 divide-y divide-[#e3e9e5]">
          {mine.slice(0, 20).map((r) => {
            const { status } = r;
            return (
              <li key={r.id}>
                <Link href={`/exercise/${r.id}`} className="flex items-center justify-between gap-3 py-3">
                  <span>
                    <span className="block text-[15px] font-semibold text-[var(--chalk)]">{formatMonthDay(r.logged_at)}</span>
                    <span className="mt-0.5 block text-[13px] text-[var(--chalk-muted)]">{r.progress_hold_count}/{route.hold_count} · {r.attempt_count}회</span>
                  </span>
                  {countsAsStamp(status) && <Tag>완등</Tag>}
                  {status === "rejected" && <Tag muted>인증 안 됨</Tag>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
  const members = done && (
    <section className={box}>
      <h2 className={heading}>완등한 회원</h2>
      {finishers.size === 0 ? <p className="mt-3 text-[14px] text-[var(--chalk-muted)]">아직 인증된 완등이 없어요</p> : (
        <ul className="mt-2 divide-y divide-[#e3e9e5]">
          {[...finishers].slice(0, 50).map(([id, f]) => (
            <li key={id} className="flex items-center gap-3 py-3">
              <MemberAvatar profileId={id} className="h-[42px] w-[42px]">
                <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-[var(--primary-muted)] font-semibold text-[var(--primary)]" aria-hidden>{f.name.slice(0, 1)}</span>
              </MemberAvatar>
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold text-[var(--chalk)]">{f.name}<MemberTitle profileId={id} /></span>
                <span className="mt-0.5 block text-[13px] text-[var(--chalk-muted)]">{formatMonthDay(f.date)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  // 휴대폰은 한 줄로(order 순서), PC는 두 줄로 나눠 놓는다
  const column = "contents md:flex md:min-w-0 md:flex-col md:gap-4";
  return (
    <div className="mx-auto flex max-w-[1080px] flex-col gap-4 pb-6 md:grid md:grid-cols-2 md:items-start md:gap-x-[30px] md:py-9">
      <div className={column}>
        <div className="order-1">{visual}</div>
        {done && <div className="order-3">{days}</div>}
      </div>
      <div className={column}>
        <div className="order-2">{info}</div>
        <div className="order-4">{done ? members : days}</div>
        {!route.archived_at && <Link href={newLogHref({ route: route.id })} className={`${button.primary} order-5 shrink-0`}>이 코스 기록하기</Link>}
      </div>
    </div>
  );
}
