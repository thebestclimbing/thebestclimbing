"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyPublished } from "@/lib/push/titles";
import { requireAdmin } from "@/lib/require-admin";
import { BADGE_NAMES } from "@/lib/gamification/art";
import { parseCondition } from "@/lib/gamification/evaluate";

type ActionResult = { ok: true } | { ok: false; error: string };

export type ChallengeInput = {
  id?: string;
  title: string;
  description: string;
  message: string;
  kind: string;
  badgeKey: string;
  condition: Record<string, unknown>;
  /** "draft" 비공개 | "now" 바로 공개 | YYYY-MM-DD 그날 0시(한국) 공개 */
  publish: string;
};

const NOT_ADMIN: ActionResult = { ok: false, error: "관리자만 사용할 수 있습니다." };

const canonical = (v: unknown): string =>
  JSON.stringify(v, (_, x) =>
    x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x
  );

export async function saveChallenge(input: ChallengeInput): Promise<ActionResult> {
  if (!(await requireAdmin())) return NOT_ADMIN;
  const title = String(input.title ?? "").trim();
  if (!title || title.length > 20) return { ok: false, error: "칭호는 1~20자로 입력해 주세요." };

  let condition;
  try {
    condition = parseCondition(input.condition);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "조건을 확인해 주세요." };
  }

  const now = new Date();
  let publishAt: string | null = null;
  if (input.publish === "now") publishAt = now.toISOString();
  else if (/^\d{4}-\d{2}-\d{2}$/.test(input.publish)) {
    const date = new Date(`${input.publish}T00:00:00+09:00`);
    if (Number.isNaN(date.getTime())) return { ok: false, error: "공개일을 확인해 주세요." };
    // 지난 날짜로 두면 이미 판정을 마친 회원이 건너뛰어지므로 지금 공개한 것으로 본다
    publishAt = (date < now ? now : date).toISOString();
  }

  const admin = createAdminClient();
  const values = {
    title,
    description: String(input.description ?? "").trim().slice(0, 100),
    message: String(input.message ?? "").trim().slice(0, 100),
    kind: input.kind === "tease" ? "tease" : "praise",
    badge_key: BADGE_NAMES[input.badgeKey] ? input.badgeKey : null,
    condition,
    publish_at: publishAt,
    updated_at: now.toISOString(),
  };

  const opensNow = publishAt !== null && new Date(publishAt) <= now;
  if (!input.id) {
    const { data: last } = await admin.from("challenges").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const { data: created, error } = await admin.from("challenges").insert({ ...values, sort_order: (last?.sort_order ?? 0) + 1 }).select("id").single();
    if (error) return { ok: false, error: error.message };
    if (opensNow) notifyPublished(admin, { id: created.id, title });
  } else {
    const [{ data: current }, { count }] = await Promise.all([
      admin.from("challenges").select("condition, publish_at").eq("id", input.id).maybeSingle(),
      admin.from("challenge_achievements").select("challenge_id", { count: "exact", head: true }).eq("challenge_id", input.id),
    ]);
    if (!current) return { ok: false, error: "챌린지를 찾을 수 없습니다." };
    const conditionChanged = canonical(current.condition) !== canonical(condition);
    if (count && conditionChanged) {
      return { ok: false, error: `이미 ${count}명이 받은 챌린지라 조건은 바꿀 수 없습니다. 새 챌린지로 등록해 주세요.` };
    }
    // 공개 중인 챌린지의 문구만 고칠 때는 공개 시각을 유지해 불필요한 재판정을 막는다
    const live = current.publish_at && new Date(current.publish_at) <= now;
    if (live && publishAt && new Date(publishAt) <= now && !conditionChanged) values.publish_at = current.publish_at;
    const { error } = await admin.from("challenges").update(values).eq("id", input.id);
    if (error) return { ok: false, error: error.message };
    if (opensNow && !live) notifyPublished(admin, { id: input.id, title });
  }
  revalidatePath("/admin/challenges");
  return { ok: true };
}

export async function deleteChallenge(id: string): Promise<ActionResult> {
  if (!(await requireAdmin())) return NOT_ADMIN;
  const { error } = await createAdminClient().from("challenges").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/challenges");
  return { ok: true };
}
