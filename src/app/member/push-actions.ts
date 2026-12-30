"use server";

import { cleanKinds, parseDevice, type PushKind } from "@/lib/push/kinds";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type ActionResult = { ok: true } | { ok: false; error: string };

const LOGIN_REQUIRED: ActionResult = { ok: false, error: "로그인이 필요합니다." };
const FAILED: ActionResult = { ok: false, error: "저장하지 못했어요. 다시 해주세요." };

async function currentUserId(): Promise<string | null> {
  const { data: { user } } = await (await createClient()).auth.getUser();
  return user?.id ?? null;
}

/** 이 기기로 알림을 받는다. 다른 회원이 쓰던 기기면 지금 회원으로 바꾼다. */
export async function saveDevice(input: unknown): Promise<ActionResult> {
  const id = await currentUserId();
  if (!id) return LOGIN_REQUIRED;
  const device = parseDevice(input);
  if (!device) return { ok: false, error: "이 브라우저에서는 알림을 켤 수 없어요." };
  const { error } = await createAdminClient().from("push_subscriptions").upsert({ ...device, profile_id: id }, { onConflict: "endpoint" });
  if (error) console.error("[saveDevice]", error);
  return error ? FAILED : { ok: true };
}

export async function removeDevice(endpoint: string): Promise<void> {
  const id = await currentUserId();
  if (!id || typeof endpoint !== "string") return;
  await createAdminClient().from("push_subscriptions").delete().eq("profile_id", id).eq("endpoint", endpoint);
}

export async function setPushOff(kinds: PushKind[]): Promise<ActionResult> {
  const id = await currentUserId();
  if (!id) return LOGIN_REQUIRED;
  const { error } = await createAdminClient().from("push_settings").upsert({ profile_id: id, off_kinds: cleanKinds(kinds), updated_at: new Date().toISOString() });
  if (error) console.error("[setPushOff]", error);
  return error ? FAILED : { ok: true };
}
