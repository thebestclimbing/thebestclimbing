"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/require-admin";
import { AUTO_KINDS, type AutoKind } from "@/lib/push/kinds";
import { pushPublicKey, sendPush } from "@/lib/push/send";
import { createAdminClient } from "@/lib/supabase/admin";
import { PUSH_LINKS } from "./links";

type SendResult = { ok: true; sent: number } | { ok: false; error: string };

const NOT_ADMIN: SendResult = { ok: false, error: "관리자만 사용할 수 있습니다." };
const NO_KEY: SendResult = { ok: false, error: "알림 키가 아직 설정되지 않았습니다." };

/** 관리자가 직접 쓴 알림. memberIds가 null이면 전체에게 보낸다. */
export async function sendMessage(input: { title: string; body: string; url: string; memberIds: string[] | null }): Promise<SendResult> {
  if (!(await requireAdmin())) return NOT_ADMIN;
  if (!pushPublicKey()) return NO_KEY;
  const title = String(input.title ?? "").trim().slice(0, 50);
  const body = String(input.body ?? "").trim().slice(0, 200);
  if (!title) return { ok: false, error: "제목을 입력해 주세요." };
  const ids = input.memberIds === null ? null : Array.isArray(input.memberIds) ? [...new Set(input.memberIds.map(String))] : [];
  if (ids?.length === 0) return { ok: false, error: "받을 회원을 골라 주세요." };
  const url = PUSH_LINKS.find((l) => l.url === input.url)?.url ?? "/";

  const admin = createAdminClient();
  const sent = await sendPush(admin, ids ?? "all", "news", { title, body, url });
  revalidatePath("/admin/push");
  if (sent === 0) return { ok: false, error: "알림이 나간 회원이 없어요. 받는 회원이 알림을 켰는지 확인해 주세요." };
  return { ok: true, sent };
}

/** 센터 전체의 자동 알림을 켜고 끈다. 회원이 따로 끈 것은 그대로 둔다. */
export async function setAutoPush(kind: AutoKind, enabled: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await requireAdmin())) return { ok: false, error: "관리자만 사용할 수 있습니다." };
  if (!AUTO_KINDS.includes(kind)) return { ok: false, error: "잘못된 요청입니다." };
  const { error } = await createAdminClient().from("push_auto_settings").upsert({ kind, enabled: enabled === true, updated_at: new Date().toISOString() });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/push");
  return { ok: true };
}

/** 공지를 올린 뒤 알림으로도 알린다. */
export async function pushNotice(noticeId: string): Promise<SendResult> {
  if (!(await requireAdmin())) return NOT_ADMIN;
  if (!pushPublicKey()) return NO_KEY;
  const admin = createAdminClient();
  const { data } = await admin.from("notices").select("id, title, body").eq("id", noticeId).maybeSingle();
  if (!data) return { ok: false, error: "공지를 찾을 수 없습니다." };
  const sent = await sendPush(admin, "all", "news", { title: `공지: ${data.title}`, body: String(data.body ?? "").replace(/\s+/g, " ").trim(), url: `/notice/${data.id}`, tag: `notice-${data.id}` });
  return { ok: true, sent };
}
