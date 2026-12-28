"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { scoreTier } from "@/lib/gamification/evaluate";
import { memberSeasonPoint, requestResync, revokeBrokenChallenges } from "@/lib/gamification/server";

type ActionResult = { ok: true } | { ok: false; error: string };

async function currentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

const LOGIN_REQUIRED: ActionResult = { ok: false, error: "로그인이 필요합니다." };

export async function setClimber(type: string): Promise<ActionResult> {
  const id = await currentUserId();
  if (!id) return LOGIN_REQUIRED;
  if (type !== "female" && type !== "male") return { ok: false, error: "클라이머를 골라 주세요." };
  const { error } = await createAdminClient().from("profiles").update({ climber_type: type }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/member");
  return { ok: true };
}

/** 대표 칭호. 실제로 받은 칭호만 달 수 있다. */
export async function setTitle(choice: { challengeId: string } | { scoreTier: number } | null): Promise<ActionResult> {
  const id = await currentUserId();
  if (!id) return LOGIN_REQUIRED;
  const admin = createAdminClient();
  const values: { title_challenge_id: string | null; title_score_tier: number | null } = { title_challenge_id: null, title_score_tier: null };

  if (choice && "challengeId" in choice) {
    const { data } = await admin
      .from("challenge_achievements")
      .select("challenge_id")
      .eq("profile_id", id)
      .eq("challenge_id", choice.challengeId)
      .maybeSingle();
    if (!data) return { ok: false, error: "아직 받지 않은 칭호예요." };
    values.title_challenge_id = choice.challengeId;
  } else if (choice) {
    const tier = choice.scoreTier;
    if (!Number.isInteger(tier) || tier < 0 || tier > scoreTier(await memberSeasonPoint(admin, id))) {
      return { ok: false, error: "아직 받지 않은 칭호예요." };
    }
    values.title_score_tier = tier;
  }

  const { error } = await admin.from("profiles").update(values).eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/member");
  revalidatePath("/exercise/challenges");
  return { ok: true };
}

export async function setAllowTease(allow: boolean): Promise<ActionResult> {
  const id = await currentUserId();
  if (!id) return LOGIN_REQUIRED;
  const admin = createAdminClient();
  const { error } = await admin.from("profiles").update({ allow_tease: allow === true }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  if (allow === true) await requestResync(admin, id);
  else await revokeBrokenChallenges(admin, id);
  revalidatePath("/member");
  return { ok: true };
}

export async function markNoticesSeen(ids: string[]): Promise<void> {
  const id = await currentUserId();
  if (!id || !Array.isArray(ids) || ids.length === 0) return;
  await createAdminClient()
    .from("member_notices")
    .update({ seen_at: new Date().toISOString() })
    .eq("profile_id", id)
    .in("id", ids.slice(0, 100));
}
