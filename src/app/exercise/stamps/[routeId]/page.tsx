import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { MemberAvatar, MemberTitle } from "@/components/gamification/MemberBadge";
import { StampBadge } from "@/components/gamification/StampBadge";
import { sceneButton } from "@/components/gamification/Scene";
import { countsAsStamp, logStatus } from "@/lib/gamification/evaluate";
import { fetchAll, gradeOf, loadRoutes } from "@/lib/gamification/server";
import { WALL_TYPE_LABELS } from "@/types/database";
import type { ClimberType, WallType } from "@/types/database";
import MotionReplay from "./MotionReplay";

type Row = {
  id: string;
  profile_id: string;
  progress_hold_count: number;
  attempt_count: number;
  is_completed: boolean;
  completion_requested: boolean;
  rejected_at: string | null;
  logged_at: string;
  profile: { name: string } | { name: string }[] | null;
};

const STATUS_TEXT = { approved: "완등", pending: "인증 대기 중", rejected: "인증 안 됨", none: "" } as const;

export default async function StampDetailPage({ params }: { params: Promise<{ routeId: string }> }) {
  const { routeId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/exercise/stamps/${routeId}`);

  const admin = createAdminClient();
  const route = (await loadRoutes(admin)).find((r) => r.id === routeId);
  if (!route) notFound();
  const [rows, { data: me }] = await Promise.all([
    fetchAll<Row>((a, b) =>
      admin
        .from("exercise_logs")
        .select("id, profile_id, progress_hold_count, attempt_count, is_completed, completion_requested, rejected_at, logged_at, profile:profiles(name)")
        .eq("route_id", routeId)
        .order("logged_at", { ascending: false })
        .order("id")
        .range(a, b)
    ),
    admin.from("profiles").select("climber_type").eq("id", user.id).single(),
  ]);

  const mine = rows.filter((r) => r.profile_id === user.id);
  const stamps = mine.filter((r) => countsAsStamp(logStatus(r)));
  const best = Math.max(0, ...mine.map((r) => Math.min(r.progress_hold_count, route.hold_count)));
  const average = rows.length ? Math.round(rows.reduce((s, r) => s + Math.min(r.progress_hold_count, route.hold_count), 0) / rows.length) : 0;

  // 다른 회원에게는 센터가 인증한 완등만 보여준다
  const finishers = new Map<string, { name: string; date: string }>();
  for (const r of rows) {
    if (!r.is_completed) continue;
    const profile = Array.isArray(r.profile) ? r.profile[0] : r.profile;
    finishers.set(r.profile_id, { name: profile?.name ?? "-", date: r.logged_at });
  }
  const grade = gradeOf(route);

  return (
    <div className="renewal mx-auto max-w-2xl px-4 py-8">
      <Link href="/exercise/stamps" className="text-sm text-[var(--chalk-muted)] hover:text-[var(--chalk)]">‹ 내 스탬프</Link>
      <div className="mt-4 flex flex-col items-center text-center">
        <StampBadge
          name={route.name}
          grade={grade}
          stampKey={route.stamp_key}
          count={stamps.length}
          pending={stamps.length > 0 && stamps.every((r) => !r.is_completed)}
          className="w-36"
        />
        <h1 className="mt-4 text-3xl font-black text-[var(--chalk)]">{route.name}</h1>
        <p className="mt-1 text-sm text-[var(--chalk-muted)]">
          {WALL_TYPE_LABELS[route.wall_type as WallType] ?? route.wall_type} · {grade} · 홀드 {route.hold_count}개
        </p>
        {route.archived_at && <p className="mt-2 rounded-full bg-[var(--surface-muted)] px-3 py-1 text-xs text-[var(--chalk-muted)]">지금은 벽에 없는 코스예요. 스탬프는 그대로 남아요.</p>}
        {stamps.length > 0 ? (
          <MotionReplay motionKey={route.motion_key} routeName={route.name} climberType={(me?.climber_type as ClimberType | null) ?? null} />
        ) : (
          <p className="mt-3 text-sm text-[var(--chalk-muted)]">완등하면 스탬프와 완등 모션이 열려요</p>
        )}
      </div>

      <dl className="mt-6 grid grid-cols-3 gap-2 text-center">
        {[
          ["완등한 회원", `${finishers.size}명`],
          ["평균 홀드", `${average}개`],
          ["기록 수", `${rows.length}개`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-[var(--primary-muted)] px-2 py-3">
            <dt className="text-xs text-[var(--chalk-muted)]">{label}</dt>
            <dd className="mt-0.5 font-bold text-[var(--primary)]">{value}</dd>
          </div>
        ))}
      </dl>

      {!route.archived_at && (
        <Link href={`/exercise?route=${route.id}`} className={`mt-4 ${sceneButton()}`}>이 코스 기록하기</Link>
      )}

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold text-[var(--chalk)]">내가 도전한 날</h2>
        {mine.length === 0 ? (
          <p className="card rounded-2xl p-5 text-sm text-[var(--chalk-muted)]">아직 도전한 기록이 없어요.</p>
        ) : (
          <>
            <p className="mb-2 text-sm text-[var(--chalk-muted)]">내 최고 기록 {best}/{route.hold_count}</p>
            <ul className="card divide-y divide-[var(--border)] rounded-2xl px-4">
              {mine.slice(0, 20).map((r) => (
                <li key={r.id}>
                  <Link href={`/exercise/${r.id}`} className="flex items-center justify-between py-3 text-sm">
                    <span className="text-[var(--chalk)]">{r.logged_at}</span>
                    <span className="text-[var(--chalk-muted)]">
                      {STATUS_TEXT[logStatus(r)] && <span className="mr-2 font-semibold text-[var(--primary)]">{STATUS_TEXT[logStatus(r)]}</span>}
                      {r.progress_hold_count}/{route.hold_count} · {r.attempt_count}회
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold text-[var(--chalk)]">완등한 회원</h2>
        {finishers.size === 0 ? (
          <p className="card rounded-2xl p-5 text-sm text-[var(--chalk-muted)]">아직 인증된 완등이 없어요. 첫 완등자가 되어 보세요!</p>
        ) : (
          <ul className="card divide-y divide-[var(--border)] rounded-2xl px-4">
            {[...finishers].slice(0, 50).map(([id, f]) => (
              <li key={id} className="flex items-center gap-3 py-3 text-sm">
                <MemberAvatar profileId={id} className="h-9 w-9">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--primary-muted)] font-semibold text-[var(--primary)]" aria-hidden>{f.name.slice(0, 1)}</span>
                </MemberAvatar>
                <span className="min-w-0 flex-1 text-[var(--chalk)]">{f.name}<MemberTitle profileId={id} /></span>
                <span className="text-xs text-[var(--chalk-muted)]">{f.date}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
