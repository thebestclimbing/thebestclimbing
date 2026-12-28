import Link from "next/link";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { SCORE_TITLES, scoreTier } from "@/lib/gamification/evaluate";
import { memberSeasonPoint } from "@/lib/gamification/server";
import TitlePicker, { type TitleOption } from "./TitlePicker";

export default async function TitlePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/member/title");

  const admin = createAdminClient();
  const [{ data: profile }, { data: owned }, point] = await Promise.all([
    admin.from("profiles").select("title_challenge_id, title_score_tier").eq("id", user.id).single(),
    admin
      .from("challenge_achievements")
      .select("challenge:challenges(id, title, description, badge_key)")
      .eq("profile_id", user.id)
      .order("achieved_at", { ascending: false }),
    memberSeasonPoint(admin, user.id),
  ]);

  type Challenge = { id: string; title: string; description: string; badge_key: string | null };
  const challenges = ((owned ?? []) as unknown as { challenge: Challenge | Challenge[] | null }[]).flatMap((r) => r.challenge ?? []);
  const options: TitleOption[] = [
    ...challenges.map((c) => ({ key: c.id, title: c.title, note: c.description, badgeKey: c.badge_key, choice: { challengeId: c.id } })),
    ...SCORE_TITLES.filter((t) => t.tier <= scoreTier(point)).map((t) => ({
      key: `score${t.tier}`,
      title: t.title,
      note: `점수 칭호 · ${t.range}`,
      badgeKey: `score${t.tier}`,
      choice: { scoreTier: t.tier },
    })),
  ];
  const current = profile?.title_challenge_id ?? (profile?.title_score_tier != null ? `score${profile.title_score_tier}` : null);

  return (
    <div className="renewal mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-bold text-[var(--chalk)]">대표 칭호 고르기</h1>
      <p className="mb-5 mt-1 text-sm text-[var(--chalk-muted)]">이름 옆에 보여줄 칭호를 하나 골라요</p>
      <TitlePicker options={options} current={current} />
      <p className="mt-6">
        <Link href="/member" className="text-sm text-[var(--chalk-muted)] underline hover:text-[var(--chalk)]">내 회원정보로</Link>
      </p>
    </div>
  );
}
