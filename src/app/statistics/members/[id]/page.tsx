import Image from "next/image";
import { notFound } from "next/navigation";
import { ChallengeBadge } from "@/components/gamification/ChallengeBadge";
import { Climber } from "@/components/gamification/Climber";
import { StampIcon } from "@/components/gamification/StampBadge";
import { card } from "@/components/ui/kit";
import { loadClimbLogs } from "@/lib/climb-logs";
import { getMemberBadges, type Admin } from "@/lib/gamification/server";
import { getRanking, isStackedSeason, loadSeasonPoints, loadSeasons, pickSeason } from "@/lib/rankings";
import { scoreByRoute } from "@/lib/season-score";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const heading = "text-[18px] font-semibold text-[var(--chalk)]";

/** 공개된 챌린지 중 받은 것. 놀림 챌린지를 꺼 둔 회원이면 그것은 뺀다. */
async function loadBadges(admin: Admin, profileId: string, allowTease: boolean) {
  const { data, error } = await admin
    .from("challenge_achievements")
    .select("challenge:challenges!inner(id, title, kind, badge_key, sort_order, publish_at)")
    .eq("profile_id", profileId)
    .lte("challenge.publish_at", new Date().toISOString());
  if (error) throw new Error(error.message);
  type Item = { id: string; title: string; kind: string; badge_key: string | null; sort_order: number };
  return ((data ?? []) as unknown as { challenge: Item }[])
    .map((r) => r.challenge)
    .filter((c) => allowTease || c.kind !== "tease")
    .sort((a, b) => a.sort_order - b.sort_order);
}

export default async function MemberProfilePage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ type?: string; season?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const type = query.type === "outdoor" ? "outdoor" : "indoor";
  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("name, allow_tease").eq("id", id).maybeSingle();
  if (!profile) notFound();

  const season = pickSeason(await loadSeasons(admin, type), query.season);
  const [ranking, points, stacked, logs, badges, challenges] = await Promise.all([
    season ? getRanking(admin, type, season.id) : [],
    season ? loadSeasonPoints(admin, type, season.id) : new Map<string, number>(),
    season ? isStackedSeason(admin, season.id) : false,
    season ? loadClimbLogs(admin, type, id, season.id) : [],
    getMemberBadges(admin, [id]),
    loadBadges(admin, id, profile.allow_tease !== false),
  ]);
  const mine = ranking.find((r) => r.id === id);
  const ranked = !!mine && (mine.point > 0 || mine.count > 0);
  // 순위와 같은 기준: 이번 시즌에 승인된 완등
  const approved = logs.filter((l) => l.status === "approved");
  const scores = scoreByRoute(approved, points, stacked);
  const routes = [...new Map(approved.map((l) => [l.routeId, l])).values()]
    .map((l) => ({ ...l, times: approved.filter((a) => a.routeId === l.routeId).length, point: points.has(l.routeId) ? scores.get(l.routeId)! : null }))
    .sort((a, b) => (b.point ?? -1) - (a.point ?? -1) || a.name.localeCompare(b.name, "ko"));
  const badge = badges[id];

  const stats = [
    [type === "indoor" ? "센터랭크" : "외벽랭크", ranked ? `${mine.rank}위` : "-"],
    ["점수", `${(mine?.point ?? 0).toLocaleString()}점`],
    ["완등", `${routes.length}개`],
  ];
  const badgeList = (
    <ul className="grid grid-cols-4 justify-items-center gap-x-3 gap-y-4">
      {challenges.map((c) => <li key={c.id} className="w-full max-w-[66px]"><ChallengeBadge badgeKey={c.badge_key} title={c.title} className="w-full" /></li>)}
    </ul>
  );

  return (
    <div className="mx-auto flex max-w-[1080px] flex-col gap-4 pb-6 md:grid md:grid-cols-2 md:items-start md:gap-x-[30px] md:py-9">
      <section className={`${card} p-[18px] md:p-[22px]`}>
        <div className="relative h-[180px] overflow-hidden rounded-[20px] bg-[#9ed9ae] md:h-[300px]">
          <Image src="/gamification/wall.webp" alt="" fill priority unoptimized sizes="(min-width: 768px) 500px, 100vw" className="object-cover object-[50%_100%]" />
          <Climber type={badge?.climberType} look={badge?.look} pose="cheer" className="absolute bottom-2.5 left-1/2 h-[154px] w-auto -translate-x-1/2 md:bottom-4 md:h-[256px]" />
        </div>
        <h1 className="mt-3 text-center font-display text-[25px] leading-8 text-[var(--chalk)] md:text-[27px]">{profile.name}</h1>
        {badge?.title && <p className="mt-2 text-center text-[14px] text-[#4b5a52]">{badge.title}</p>}
        {challenges.length > 0 && <div className="mt-4 hidden md:block">{badgeList}</div>}
      </section>

      <div className="flex min-w-0 flex-col gap-4 md:gap-2">
        <dl className={`${card} grid grid-cols-3 p-[18px] md:gap-2.5 md:rounded-none md:bg-transparent md:p-0 md:shadow-none`}>
          {stats.map(([label, value]) => (
            <div key={label} className="md:rounded-[24px] md:bg-white md:p-[22px] md:shadow-[0_6px_20px_rgba(23,60,38,.07)]">
              <dt className="text-[13px] text-[var(--chalk-muted)]">{label}</dt>
              <dd className="mt-1.5 text-[18px] font-semibold text-[var(--chalk)]">{value}</dd>
            </div>
          ))}
        </dl>
        {challenges.length > 0 && <section className={`${card} p-[18px] md:hidden`}><h2 className={`${heading} mb-3`}>받은 챌린지</h2>{badgeList}</section>}
        <section className={`${card} px-[18px] pb-2 pt-[18px] md:px-[22px] md:pt-[22px]`}>
          <h2 className={heading}>완등한 {type === "indoor" ? "코스" : "외벽문제"}</h2>
          {routes.length === 0 ? <p className="py-4 text-[14px] text-[var(--chalk-muted)]">이번 시즌에 완등한 기록이 아직 없어요</p> : (
            <ul className="mt-2 divide-y divide-[#e3e9e5]">
              {routes.map((r) => (
                <li key={r.routeId} className="flex h-[72px] items-center gap-3">
                  {type === "indoor" && <StampIcon name={r.name} stampKey={r.stampKey} />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-[var(--chalk)]">{r.name}</span>
                    <span className="mt-0.5 block text-[13px] text-[var(--chalk-muted)]">{r.grade}{stacked && r.times > 1 && ` · ${r.times}번 완등`}</span>
                  </span>
                  {r.point != null && <span className="shrink-0 text-[15px] font-semibold text-[var(--chalk)]">{r.point.toLocaleString()}점</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
