import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatPhone } from "@/lib/format";
import { LogoutButton } from "@/components/LogoutButton";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMemberBadges } from "@/lib/gamification/server";
import { MemberClimberCard } from "./MemberClimberCard";
import { MoreMenu } from "./MoreMenu";
import { MemberVehicleForm } from "./MemberVehicleForm";

export default async function MemberPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/member");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("name, email, phone, membership_start, membership_end, allow_tease, role")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="mb-4 text-2xl font-bold">회원정보 조회</h1>
        <p className="text-[var(--chalk-muted)]">프로필을 불러올 수 없습니다.</p>
      </div>
    );
  }

  const badge = (await getMemberBadges(createAdminClient(), [user.id]))[user.id];

  const { data: vehicle } = await supabase
    .from("member_vehicles")
    .select("model, seat_count, memo")
    .eq("profile_id", user.id)
    .maybeSingle();

  // 완등한 루트의 랭크포인트 합산 (루트당 1회만 카운트 — 최초 완등 기준)
  const { data: completedLogs } = await supabase
    .from("exercise_logs")
    .select("route_id, route:routes(rank_point)")
    .eq("profile_id", user.id)
    .eq("is_completed", true);

  const completedRouteIds = new Set<string>();
  let rankPointSum = 0;
  for (const row of completedLogs ?? []) {
    const r = row as { route_id: string; route: { rank_point: number | null } | { rank_point: number | null }[] };
    const route = Array.isArray(r.route) ? r.route[0] : r.route;
    const point = route?.rank_point;
    if (point == null || typeof point !== "number") continue;
    if (!completedRouteIds.has(r.route_id)) {
      completedRouteIds.add(r.route_id);
      rankPointSum += point;
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-[var(--chalk)]">
        회원정보 조회
      </h1>
      <MemberClimberCard climberType={badge?.climberType ?? null} title={badge?.title ?? null} allowTease={profile.allow_tease !== false} />
      <div className="card rounded-2xl p-6">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-[var(--chalk-muted)] ">성명</dt>
            <dd className="font-medium text-[var(--chalk)]">
              {profile.name}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-[var(--chalk-muted)] ">이메일</dt>
            <dd className="font-medium text-[var(--chalk)]">
              {profile.email ?? "-"}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-[var(--chalk-muted)] ">전화번호</dt>
            <dd className="font-medium text-[var(--chalk)]">
              {formatPhone(profile.phone)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-[var(--chalk-muted)] ">회원권 기간</dt>
            <dd className="font-medium text-[var(--chalk)]">
              {profile.membership_start && profile.membership_end
                ? `${profile.membership_start} ~ ${profile.membership_end}`
                : "-"}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-[var(--chalk-muted)]">랭크</dt>
            <dd className="font-medium text-[var(--chalk)]">
              {rankPointSum > 0 ? `${rankPointSum} pt` : "0 pt"}
            </dd>
          </div>
        </dl>
      </div>
      <MemberVehicleForm
        key={vehicle ? "registered" : "new"}
        profileId={user.id}
        initial={vehicle ?? null}
      />
      <MoreMenu isAdmin={profile.role === "admin"} />
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Link
          href="/"
          className="text-sm text-[var(--chalk-muted)] underline hover:text-[var(--chalk)]"
        >
          메인으로
        </Link>
        <LogoutButton />
      </div>
    </div>
  );
}
