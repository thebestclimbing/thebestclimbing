import Link from "next/link";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { ChallengeBadge } from "@/components/gamification/ChallengeBadge";
import { Climber } from "@/components/gamification/Climber";
import { card, Tag } from "@/components/ui/kit";
import { SCORE_TITLES, scoreRange } from "@/lib/gamification/evaluate";
import { evaluateMember, getMemberBadges, loadClaimedRouteIds, memberScoreTier } from "@/lib/gamification/server";
import ExerciseTabs from "../ExerciseTabs";
import ChallengeBoard from "./ChallengeBoard";
import { challengeDetails } from "./details";

export default async function ChallengesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/exercise/challenges");

  const admin = createAdminClient();
  const [evaluation, badges, { tier, stacked }] = await Promise.all([
    evaluateMember(admin, user.id),
    getMemberBadges(admin, [user.id]),
    memberScoreTier(admin, user.id),
  ]);
  const { states } = evaluation;
  // 첫 완등 챌린지에 아직 도전 중일 때만 전체 완등 기록을 읽는다
  const needsClaimed = states.some((s) => !s.achieved && evaluation.evidence.get(s.id)?.condition.type === "first_ascent");
  const details = challengeDetails(evaluation, needsClaimed ? await loadClaimedRouteIds(admin) : new Set());
  const worn = badges[user.id];
  const achieved = states.filter((s) => s.achieved).length;

  return (
    <div className="mx-auto max-w-[1120px] pb-6 md:py-9">
      <ExerciseTabs current="challenges" />
      <section className={`${card} flex items-center gap-4 p-4 md:gap-6 md:px-8 md:py-5`}>
        {worn?.title
          ? <ChallengeBadge badgeKey={worn.badgeKey} title="" className="w-[92px] md:w-[130px]" />
          : <span aria-hidden className="h-[80px] w-[80px] shrink-0 rounded-full border-2 border-dashed border-[#cfd6d2] bg-[#f3f5f4] md:h-[112px] md:w-[112px]" />}
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-[var(--chalk-muted)] md:text-[15px]">지금 달고 있는 칭호</p>
          <p className="mt-1 font-display text-[22px] leading-7 text-[var(--chalk)] md:text-[42px] md:leading-[54px]">{worn?.title ?? "칭호 없음"}</p>
          {states.length > 0 && <p className="mt-1 hidden text-[15px] text-[#4b5a52] md:block">챌린지 {states.length}개 중 {achieved}개를 받았어요</p>}
          <Link href="/member/title" className="mt-2 inline-flex h-8 items-center rounded-xl bg-[var(--primary-muted)] px-3 text-[13px] font-semibold text-[var(--primary)] md:h-10 md:px-4 md:text-[15px]">칭호 바꾸기</Link>
        </div>
        <Climber type={worn?.climberType} look={worn?.look} pose="wave" className="hidden h-[148px] w-auto shrink-0 md:block" />
      </section>
      <ChallengeBoard states={states} details={details} />
      <section className={`${card} mt-5 p-[18px] md:p-7`}>
        <h2 className="text-[18px] font-semibold text-[var(--chalk)]">점수 칭호</h2>
        <p className="mb-2 mt-1 text-[13px] text-[#4b5a52] md:mb-5">점수를 쌓으면 자동으로 받아요. 시즌이 바뀌면 다시 시작해요.</p>
        <ul className="divide-y divide-[#e3e9e5] md:grid md:grid-cols-5 md:divide-y-0">
          {SCORE_TITLES.map((t) => {
            const got = t.tier <= tier;
            return (
              <li key={t.tier} className="flex items-center gap-3 py-3 md:flex-col md:gap-0 md:py-0 md:text-center">
                <ChallengeBadge badgeKey={`score${t.tier}`} title="" achieved={got} className="w-[52px] md:mb-1 md:w-[124px]" />
                <div className="min-w-0 flex-1">
                  <p className={`text-[15px] font-semibold md:text-[14px] ${got ? "text-[var(--chalk)]" : "text-[#4b5a52]"}`}>{t.title}</p>
                  <p className="mt-0.5 text-[13px] text-[var(--chalk-muted)] md:text-[12px]">{scoreRange(t.tier, stacked)}</p>
                </div>
                {t.tier === tier && <span className="md:mt-1.5"><Tag>지금</Tag></span>}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
