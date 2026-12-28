import Link from "next/link";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { ChallengeBadge } from "@/components/gamification/ChallengeBadge";
import { SCORE_TITLES, scoreTier } from "@/lib/gamification/evaluate";
import { evaluateMember, getMemberBadges, memberSeasonPoint } from "@/lib/gamification/server";
import ExerciseTabs from "../ExerciseTabs";
import ChallengeBoard from "./ChallengeBoard";

export default async function ChallengesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/exercise/challenges");

  const admin = createAdminClient();
  const [{ states }, badges, point] = await Promise.all([
    evaluateMember(admin, user.id),
    getMemberBadges(admin, [user.id]),
    memberSeasonPoint(admin, user.id),
  ]);
  const tier = scoreTier(point);

  return (
    <div className="renewal mx-auto max-w-4xl px-4 py-8">
      <ExerciseTabs />
      <h1 className="text-2xl font-bold text-[var(--chalk)]">챌린지</h1>
      <div className="card mt-4 flex items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <p className="text-xs text-[var(--chalk-muted)]">지금 달고 있는 칭호</p>
          <p className="mt-0.5 text-lg font-bold text-[var(--chalk)]">{badges[user.id]?.title ?? "칭호 없음"}</p>
        </div>
        <Link href="/member/title" className="shrink-0 rounded-full bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white">칭호 바꾸기</Link>
      </div>
      <ChallengeBoard states={states} />
      <section className="mt-10">
        <h2 className="text-lg font-semibold text-[var(--chalk)]">점수 칭호</h2>
        <p className="mb-3 mt-1 text-sm text-[var(--chalk-muted)]">이번 시즌 센터랭크 {point}점 · 시즌이 바뀌면 다시 시작해요</p>
        <ul className="card divide-y divide-[var(--border)] rounded-2xl px-4">
          {SCORE_TITLES.map((t) => (
            <li key={t.tier} className="flex items-center gap-4 py-3">
              <ChallengeBadge badgeKey={`score${t.tier}`} title={t.title} achieved={t.tier <= tier} className="w-12" />
              <span className="flex-1 font-semibold text-[var(--chalk)]">{t.title}</span>
              <span className="text-sm text-[var(--chalk-muted)]">{t.tier === tier ? "지금 여기" : t.range}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
