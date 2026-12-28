import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Climber } from "@/components/gamification/Climber";
import { ProgressBar } from "@/components/gamification/Scene";
import { bigCount, button, card, Tag } from "@/components/ui/kit";
import { eventState } from "@/lib/community/server";
import { formatMonthDay, formatPeriod, toISODateKST } from "@/lib/date";
import { gradeOf, type Admin } from "@/lib/gamification/server";
import { newLogHref } from "@/lib/new-log-href";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { JoinButton } from "./JoinButton";

type Period = { id: string; start_date: string; end_date: string };
type RouteMission = { id: string; name: string; grade: string; target: number; joined: number; done: number; iJoined: boolean; iDone: boolean };

async function myHolds(admin: Admin, e: Period, userId: string): Promise<number> {
  const rows = await fetchAll<{ progress_hold_count: number }>((a, b) =>
    admin.from("exercise_logs").select("progress_hold_count").eq("profile_id", userId)
      .gte("logged_at", e.start_date).lte("logged_at", `${e.end_date}T23:59:59`).order("id").range(a, b));
  return rows.reduce((sum, r) => sum + (r.progress_hold_count ?? 0), 0);
}

async function routeMissions(admin: Admin, e: Period, userId: string, joins: { user_id: string; route_id: string | null }[]): Promise<RouteMission[]> {
  const { data } = await admin.from("event_routes").select("route_id, target_count, route:routes(name, grade_value, grade_detail)").eq("event_id", e.id);
  type Row = { route_id: string; target_count: number; route: { name: string; grade_value: string; grade_detail: string } | null };
  const routes = (data ?? []) as unknown as Row[];
  if (routes.length === 0) return [];
  const logs = await fetchAll<{ profile_id: string; route_id: string }>((a, b) =>
    admin.from("exercise_logs").select("profile_id, route_id").in("route_id", routes.map((r) => r.route_id)).eq("is_completed", true)
      .gte("logged_at", e.start_date).lte("logged_at", `${e.end_date}T23:59:59`).order("id").range(a, b));
  return routes.map((r) => {
    const done = new Set(logs.filter((l) => l.route_id === r.route_id).map((l) => l.profile_id));
    const joined = new Set(joins.filter((j) => j.route_id === r.route_id).map((j) => j.user_id));
    return {
      id: r.route_id, name: r.route?.name ?? "지워진 코스", grade: r.route ? gradeOf(r.route) : "", target: r.target_count,
      joined: joined.size, done: done.size, iJoined: joined.has(userId), iDone: done.has(userId),
    };
  });
}

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/events/${id}`);

  const { data: event } = await supabase
    .from("events")
    .select("id, title, description, prize_description, mission_type, required_count, start_date, end_date, status")
    .eq("id", id)
    .maybeSingle();
  if (!event) notFound();

  const admin = createAdminClient();
  const [{ data: joinRows }, { data: reward }] = await Promise.all([
    admin.from("event_participants").select("user_id, route_id").eq("event_id", id),
    supabase.from("event_reward_logs").select("rewarded_at").eq("event_id", id).eq("user_id", user.id).maybeSingle(),
  ]);
  const joins = joinRows ?? [];
  const byRoute = event.mission_type === "route_completion";
  const missions = byRoute ? await routeMissions(admin, event, user.id, joins) : [];
  const holds = byRoute ? 0 : await myHolds(admin, event, user.id);

  const state = eventState(event);
  const open = state === "진행 중" || state === "시작 전";
  const joined = joins.some((j) => j.user_id === user.id && j.route_id === null);
  const value = byRoute ? missions.reduce((n, m) => n + m.done, 0) : holds;
  const max = byRoute ? missions.reduce((n, m) => n + m.target, 0) : event.required_count;
  const label = byRoute ? "다 함께 완등" : "내가 잡은 홀드";

  return (
    <article className="mx-auto flex max-w-[800px] flex-col gap-4 pb-6 md:gap-5 md:py-9">
      <div className="relative h-[180px] overflow-hidden rounded-[24px] bg-[#9ed9ae] md:h-[320px]">
        <Image src="/gamification/wall.webp" alt="" fill priority unoptimized sizes="800px" className="object-cover object-[50%_100%]" />
        <div className="absolute inset-x-0 bottom-3 flex justify-center gap-[12%] md:bottom-6">
          <Climber type="female" pose="cheer" className="h-[150px] w-auto md:h-[260px]" />
          <Climber type="male" pose="cheer" className="h-[150px] w-auto md:h-[260px]" />
        </div>
      </div>
      <header>
        <p className="text-[13px] text-[var(--chalk-muted)]">{state} · {formatPeriod(event.start_date, event.end_date)}</p>
        <h1 className="mt-3 break-keep font-display text-[25px] leading-[1.3] text-[var(--chalk)] md:text-[36px]">{event.title}</h1>
        {event.description && <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-[1.7] text-[var(--chalk)]">{event.description}</p>}
      </header>

      <section className={`${card} p-[18px] md:p-[22px]`}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-[var(--chalk)]">{label}</h2>
          <span className={bigCount}>{value.toLocaleString()}/{max.toLocaleString()}</span>
        </div>
        <div className="mt-3"><ProgressBar value={value} max={max} label={label} /></div>
        {event.prize_description && <p className="mt-3 whitespace-pre-wrap text-[13px] text-[var(--chalk-muted)]">상품: {event.prize_description}</p>}
        {reward && <p className="mt-2 text-[13px] font-semibold text-[var(--primary)]">{formatMonthDay(toISODateKST(reward.rewarded_at))}에 상품을 받았어요</p>}
      </section>

      {missions.length > 0 && (
        <ul className={`${card} divide-y divide-[#e3e9e5] px-[18px] py-1 md:px-[22px]`}>
          {missions.map((m) => (
            <li key={m.id} className="flex min-h-[72px] items-center gap-3 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold text-[var(--chalk)]">{m.name} <span className="font-normal text-[var(--chalk-muted)]">{m.grade}</span></span>
                <span className="mt-0.5 block text-[13px] text-[var(--chalk-muted)]">완등 {m.done}/{m.target}명 · 참여 {m.joined}명</span>
              </span>
              {m.iDone ? <Tag>완등</Tag> : m.iJoined ? <Tag>참여 중</Tag> : m.target > 0 && m.done >= m.target ? <Tag muted>마감</Tag> : open && (
                <JoinButton eventId={id} userId={user.id} routeId={m.id} className="h-[38px] shrink-0 rounded-[13px] bg-[var(--primary-muted)] px-4 text-[13px] font-semibold text-[var(--primary)] disabled:opacity-50">참여하기</JoinButton>
              )}
            </li>
          ))}
        </ul>
      )}

      {open && !byRoute && !joined && (
        <div>
          <JoinButton eventId={id} userId={user.id} className={button.soft}>이벤트 참여하기</JoinButton>
          <p className="mt-2 text-center text-[13px] text-[var(--chalk-muted)]">참여하면 잡은 홀드 수가 이벤트에 집계돼요</p>
        </div>
      )}
      {state === "진행 중" && <Link href={newLogHref()} className={button.primary}>기록하러 가기</Link>}
    </article>
  );
}
