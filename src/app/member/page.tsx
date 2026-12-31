import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProgressBar } from "@/components/gamification/Scene";
import { LogoutButton } from "@/components/LogoutButton";
import { bigCount, button, card, EmptyNote, Tag } from "@/components/ui/kit";
import { getTodayISOKST, shortMonthDay } from "@/lib/date";
import { formatPhone } from "@/lib/format";
import { getMemberBadges } from "@/lib/gamification/server";
import { cleanKinds } from "@/lib/push/kinds";
import { loadDisabledKinds, pushPublicKey } from "@/lib/push/send";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { AppCard } from "./AppCard";
import { MemberClimberCard } from "./MemberClimberCard";
import { MoreMenu } from "./MoreMenu";
import { TeaseSwitch } from "./TeaseSwitch";

const LINKS = [
  { href: "/member/info", label: "내 정보" },
  { href: "/member/vehicle", label: "내 차량 정보" },
  { href: "/reservation/guide", label: "이용 안내" },
  { href: "/games/speed-climbing", label: "게임" },
];

const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

function MembershipCard({ start, end, paused }: { start: string | null; end: string | null; paused: boolean }) {
  const today = getTodayISOKST();
  return (
    <section aria-label="회원권" className={`${card} p-[18px] md:px-[22px]`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[14px] text-[var(--chalk)]">
          회원권{paused ? <Tag muted>정지 중</Tag> : end && end < today ? <Tag muted>만료</Tag> : null}
        </h2>
        {start && end ? <span className={bigCount}>{shortMonthDay(start)}~{shortMonthDay(end)}</span> : <span className="text-[14px] text-[var(--chalk-muted)]">등록된 회원권이 없어요</span>}
      </div>
      {start && end && <div className="mt-3"><ProgressBar value={Math.min(days(start, end) + 1, Math.max(0, days(start, today) + 1))} max={days(start, end) + 1} label="회원권 지난 기간" /></div>}
    </section>
  );
}

export default async function MemberPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/member");

  const admin = createAdminClient();
  const [{ data: profile }, { data: vehicle }, badges, { data: push }, hiddenKinds] = await Promise.all([
    supabase.from("profiles").select("name, phone, membership_start, membership_end, membership_paused, allow_tease, role").eq("id", user.id).single(),
    supabase.from("member_vehicles").select("model, seat_count").eq("profile_id", user.id).maybeSingle(),
    getMemberBadges(admin, [user.id]),
    admin.from("push_settings").select("off_kinds").eq("profile_id", user.id).maybeSingle(),
    loadDisabledKinds(admin).catch(() => []),
  ]);
  if (!profile) return <div className="py-6"><EmptyNote>내 정보를 불러오지 못했어요. 잠시 후 다시 열어주세요.</EmptyNote><LogoutButton className={`${button.ghost} mt-4`} /></div>;
  const badge = badges[user.id];
  const row = "flex min-h-[47px] items-center justify-between gap-4 py-2 text-[15px] font-semibold text-[var(--chalk)]";
  const edit = "shrink-0 py-1 text-[14px] font-semibold text-[var(--chalk)] hover:text-[var(--primary)]";

  return (
    <div className="mx-auto max-w-[1080px] pb-6 md:py-9">
      <h1 className="sr-only">마이</h1>
      <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:items-start md:gap-x-[30px]">
        <MemberClimberCard name={profile.name} climberType={badge?.climberType ?? null} look={badge?.look ?? {}} title={badge?.title ?? null} />
        <div className="flex flex-col gap-4 md:gap-2.5">
          <MembershipCard start={profile.membership_start} end={profile.membership_end} paused={profile.membership_paused === true} />

          <nav aria-label="마이 메뉴" className={`${card} px-[18px] py-[18px] md:hidden`}>
            <ul className="divide-y divide-[#e3e9e5]">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="flex h-[47px] items-center justify-between text-[15px] font-semibold text-[var(--chalk)]">{l.label}<ChevronRight className="h-5 w-5 text-[#4b5a52]" aria-hidden /></Link>
                </li>
              ))}
            </ul>
          </nav>

          <section className={`${card} hidden px-[22px] pb-4 pt-[22px] md:block`}>
            <div className="mb-2 flex items-center justify-between"><h2 className="text-[18px] font-semibold text-[var(--chalk)]">내 정보</h2><Link href="/member/info" aria-label="내 정보 수정" className={edit}>수정</Link></div>
            <dl className="divide-y divide-[#e3e9e5]">
              <div className={row}><dt>이름</dt><dd className="text-[14px]">{profile.name}</dd></div>
              <div className={row}><dt>전화번호</dt><dd className="text-[14px]">{formatPhone(profile.phone)}</dd></div>
              <div className={row}>
                <div className="min-w-0"><dt>내 차량</dt><dd className="truncate text-[13px] font-normal text-[var(--chalk-muted)]">{vehicle ? `${vehicle.model} · ${vehicle.seat_count}인승` : "등록한 차량이 없어요"}</dd></div>
                <Link href="/member/vehicle" aria-label="내 차량 정보 수정" className={edit}>{vehicle ? "수정" : "등록"}</Link>
              </div>
            </dl>
          </section>

          <AppCard publicKey={pushPublicKey()} offKinds={cleanKinds(push?.off_kinds)} hiddenKinds={hiddenKinds} isAdmin={profile.role === "admin"} />
          <TeaseSwitch initial={profile.allow_tease !== false} />
          <MoreMenu isAdmin={profile.role === "admin"} />
          <LogoutButton className={button.ghost} />
        </div>
      </div>
    </div>
  );
}
