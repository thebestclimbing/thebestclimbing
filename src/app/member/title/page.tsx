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
    admin.from("profiles").select("name, title_challenge_id, title_score_tier").eq("id", user.id).single(),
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
    ...challenges.map((c) => ({ key: c.id, title: c.title, note: "받은 챌린지", badgeKey: c.badge_key, choice: { challengeId: c.id } })),
    ...SCORE_TITLES.filter((t) => t.tier <= scoreTier(point)).map((t) => ({
      key: `score${t.tier}`,
      title: t.title,
      note: "점수로 받은 칭호",
      badgeKey: `score${t.tier}`,
      choice: { scoreTier: t.tier },
    })),
  ];
  const current = profile?.title_challenge_id ?? (profile?.title_score_tier != null ? `score${profile.title_score_tier}` : null);

  return (
    <div className="mx-auto max-w-[1080px] pb-6 md:py-9">
      <h1 className="mb-6 hidden font-display text-[30px] text-[var(--chalk)] md:block">칭호 바꾸기</h1>
      <TitlePicker name={profile?.name ?? ""} options={options} current={current} />
    </div>
  );
}
