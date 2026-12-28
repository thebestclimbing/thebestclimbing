import { EmptyNote } from "@/components/ui/kit";
import { getMemberBadges, loadHomeRank, loadMemberLogs, loadRoutes, type Admin } from "@/lib/gamification/server";
import { rankHint } from "@/lib/gamification/rank-hint";
import { getKings, type KingKind } from "@/lib/kings";
import { getRanking, loadSeasons, pickSeason } from "@/lib/rankings";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { RankType } from "@/types/database";
import RankingScreen from "./RankingScreen";

const KINGS: { kind: KingKind; label: string; unit: string }[] = [
  { kind: "hold", label: "홀드왕", unit: "개" },
  { kind: "attendance", label: "출석왕", unit: "회" },
  { kind: "clip", label: "외벽왕", unit: "개" },
];

async function indoorHint(admin: Admin, userId: string, ranking: Awaited<ReturnType<typeof getRanking>>) {
  const routes = await loadRoutes(admin);
  const { rank } = await loadHomeRank(admin, userId, routes, await loadMemberLogs(admin, userId, routes), ranking);
  return rank?.hint ?? null;
}

/** 센터랭크와 외벽랭크가 함께 쓰는 화면 */
export async function RankingPage({ type, seasonId }: { type: RankType; seasonId?: string }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const admin = createAdminClient();
  const seasons = await loadSeasons(admin, type);
  const season = pickSeason(seasons, seasonId);
  if (!season) return <div className="py-9"><EmptyNote>등록된 시즌이 아직 없어요</EmptyNote></div>;

  const [ranking, kings] = await Promise.all([
    getRanking(admin, type, season.id),
    Promise.all(KINGS.map(async ({ kind, ...k }) => ({ ...k, leader: (await getKings(admin, kind, undefined, 1))[0] ?? null }))),
  ]);
  const mine = ranking.find((r) => r.id === user?.id);
  const listed = ranking.filter((r) => r.count > 0 || r.point > 0);
  const [badges, hint] = await Promise.all([
    getMemberBadges(admin, [...new Set([...listed.map((r) => r.id), ...(mine ? [mine.id] : [])])]),
    !mine || !season.current ? null
      : type === "indoor" ? indoorHint(admin, mine.id, ranking)
      : rankHint(mine.point, ranking.filter((r) => r.id !== mine.id).map((r) => r.point), []).hint,
  ]);

  return (
    <RankingScreen
      key={`${type}-${season.id}`}
      type={type}
      seasons={seasons}
      seasonId={season.id}
      rows={listed.map(({ id, name, point, count }) => ({ id, name, point, count, badge: badges[id] ?? null }))}
      // 외벽은 하는 회원이 적어서, 외벽 기록이 있을 때만 내 순위를 보여준다
      me={mine && (type === "indoor" || mine.count > 0) ? { id: mine.id, name: mine.name, point: mine.point, count: mine.count, badge: badges[mine.id] ?? null, hint } : null}
      loggedIn={!!user}
      kings={kings}
    />
  );
}
