"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isEmailOrEmpty, loginEmail, loginPassword, visibleEmail } from "@/lib/member-auth";
import { phoneDigits } from "@/lib/reservation";
import { cleanLook, lookKey, type ClimberLook } from "@/lib/gamification/look";
import { memberScoreTier, requestResync, revokeBrokenChallenges } from "@/lib/gamification/server";

type ActionResult = { ok: true } | { ok: false; error: string };

async function currentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

const LOGIN_REQUIRED: ActionResult = { ok: false, error: "로그인이 필요합니다." };

/** 캐릭터와 부위별 색을 함께 저장한다. */
export async function setClimber(type: string, look: ClimberLook = {}): Promise<ActionResult> {
  const id = await currentUserId();
  if (!id) return LOGIN_REQUIRED;
  if (type !== "female" && type !== "male") return { ok: false, error: "클라이머를 골라 주세요." };
  const admin = createAdminClient();
  const colors = cleanLook(look);
  let { error } = await admin.from("profiles").update({ climber_type: type, climber_look: colors }).eq("id", id);
  // 052 마이그레이션 전에는 색을 저장할 칸이 없다. 색을 고르지 않았다면 캐릭터만 저장한다
  if (error?.code === "PGRST204") {
    if (lookKey(colors)) return { ok: false, error: "아직 색을 저장할 수 없어요. 잠시 뒤 다시 시도해 주세요." };
    ({ error } = await admin.from("profiles").update({ climber_type: type }).eq("id", id));
  }
  if (error) return { ok: false, error: error.message };
  revalidatePath("/member");
  return { ok: true };
}

/**
 * 이름·전화번호·이메일 수정. 로그인은 이름 + 전화번호 뒤 4자리로 하므로
 * 로그인 계정(이메일, 비밀번호)과 회원 정보를 함께 바꾼다.
 */
export async function updateMyInfo(input: { name: string; phone: string; email: string }): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return LOGIN_REQUIRED;

  const name = String(input.name ?? "").trim().slice(0, 30);
  const phone = phoneDigits(String(input.phone ?? ""));
  const typed = String(input.email ?? "").trim().slice(0, 100);
  if (!name) return { ok: false, error: "이름을 입력해 주세요." };
  if (!phone) return { ok: false, error: "전화번호를 확인해 주세요." };
  if (!isEmailOrEmpty(typed)) return { ok: false, error: "이메일을 확인해 주세요." };

  const FAILED: ActionResult = { ok: false, error: "저장하지 못했어요. 다시 해주세요." };
  const admin = createAdminClient();
  const { data: before, error: loadError } = await admin.from("profiles").select("phone, phone_tail4, email").eq("id", user.id).single();
  if (loadError || !user.email) return FAILED;

  const tail4 = phone.slice(-4);
  // 이메일도 전화번호도 그대로면 지금 로그인 주소를 유지한다
  const samePhone = String(before.phone ?? "").replace(/\D/g, "") === phone;
  const email = !typed && !visibleEmail(before.email) && samePhone ? user.email : loginEmail(typed, phone);
  const newEmail = email !== user.email.toLowerCase();
  const newPassword = tail4 !== before.phone_tail4;

  if (newEmail || newPassword) {
    const { error } = await admin.auth.admin.updateUserById(user.id, {
      ...(newEmail && { email, email_confirm: true }),
      ...(newPassword && { password: loginPassword(tail4) }),
    });
    if (error) {
      if (error.code === "email_exists") return { ok: false, error: typed ? "이미 다른 회원이 쓰는 이메일이에요." : "이미 가입된 전화번호예요." };
      console.error("[updateMyInfo] auth", error);
      return FAILED;
    }
  }

  const { error } = await admin.from("profiles").update({ name, phone, phone_tail4: tail4, email }).eq("id", user.id);
  if (error) {
    console.error("[updateMyInfo] profile", error);
    if (newEmail || newPassword) {
      const { error: undoError } = await admin.auth.admin.updateUserById(user.id, {
        ...(newEmail && { email: user.email, email_confirm: true }),
        ...(newPassword && { password: loginPassword(before.phone_tail4) }),
      });
      if (undoError) console.error("[updateMyInfo] undo", undoError);
    }
  }
  // 비밀번호가 바뀌면 기존 로그인이 풀리므로 바로 다시 로그인한다
  if (newPassword) {
    await supabase.auth.signInWithPassword(error
      ? { email: user.email, password: loginPassword(before.phone_tail4) }
      : { email, password: loginPassword(tail4) });
  }
  if (error) return FAILED;
  revalidatePath("/", "layout");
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
    if (!Number.isInteger(tier) || tier < 0 || tier > (await memberScoreTier(admin, id)).tier) {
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
