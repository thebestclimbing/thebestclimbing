"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPush } from "@/lib/push/send";
import { requireAdmin } from "@/lib/require-admin";
import { getRanking, type RankEntry } from "@/lib/rankings";
import { collectStamps } from "@/lib/gamification/evaluate";
import { gradeOf, loadMemberLogs, loadRoutes, revokeBrokenChallenges } from "@/lib/gamification/server";
import type { LogKind, ReviewNotice } from "@/lib/gamification/types";
import { HOLD_COLOR_LABELS, OUTDOOR_LOCATION_LABELS } from "@/types/database";
import type { HoldColor, OutdoorLocation } from "@/types/database";

type ActionResult = { ok: true } | { ok: false; error: string };

const ALREADY = "이미 처리됐거나 회원이 수정한 기록입니다. 새로고침해 주세요.";

/** 완등 승인/반려. 대기 중인 기록일 때만 바뀌므로 두 번 눌러도 안내가 중복되지 않는다. */
export async function reviewCompletion(kind: LogKind, logId: string, decision: "approve" | "reject"): Promise<ActionResult> {
  const adminId = await requireAdmin();
  if (!adminId) return { ok: false, error: "관리자만 처리할 수 있습니다." };
  if (decision !== "approve" && decision !== "reject") return { ok: false, error: "잘못된 요청입니다." };

  const admin = createAdminClient();
  const outdoor = kind === "outdoor";
  const table = outdoor ? "outdoor_exercise_logs" : "exercise_logs";

  const { data: target } = await admin.from(table).select("*").eq("id", logId).maybeSingle();
  if (!target) return { ok: false, error: "기록을 찾을 수 없습니다." };
  const profileId = target.profile_id as string;
  const seasonId = target.season_id as string | null;
  // 순위는 안내에만 쓰므로 조회에 실패해도 승인은 진행한다
  const ranking = async (): Promise<RankEntry[]> =>
    seasonId ? getRanking(admin, outdoor ? "outdoor" : "indoor", seasonId).catch(() => []) : [];

  const before = decision === "approve" ? await ranking() : [];

  const now = new Date().toISOString();
  const { data: updated, error } = await admin
    .from(table)
    .update({
      is_completed: decision === "approve",
      completion_requested: false,
      rejected_at: decision === "reject" ? now : null,
      reviewed_at: now,
      reviewed_by: adminId,
    })
    .eq("id", logId)
    .eq("completion_requested", true)
    .eq("is_completed", false)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!updated?.length) return { ok: false, error: ALREADY };

  // 여기부터는 안내용 정보. 실패해도 승인/반려 자체는 이미 끝났다.
  const payload: ReviewNotice["payload"] = { logKind: outdoor ? "outdoor" : "indoor", logId, routeName: "", grade: "" };
  try {
    if (outdoor) {
      const { data: r } = await admin
        .from("outdoor_routes")
        .select("outdoor_location, hold_color, grade_value, grade_detail")
        .eq("id", target.outdoor_route_id)
        .single();
      if (r) {
        payload.routeName = `${OUTDOOR_LOCATION_LABELS[r.outdoor_location as OutdoorLocation] ?? ""} ${HOLD_COLOR_LABELS[r.hold_color as HoldColor] ?? ""}`.trim();
        payload.grade = gradeOf(r);
      }
    } else {
      const routes = await loadRoutes(admin);
      const route = routes.find((r) => r.id === target.route_id);
      if (route) {
        payload.routeName = route.name;
        payload.grade = gradeOf(route);
        payload.stampKey = route.stamp_key;
      }
      if (decision === "approve") {
        payload.stampCount = collectStamps(await loadMemberLogs(admin, profileId, routes)).get(target.route_id)?.count ?? 1;
      } else {
        payload.lostTitles = (await revokeBrokenChallenges(admin, profileId)).map((c) => c.title);
      }
    }
    if (decision === "approve") {
      const mine = (list: RankEntry[]) => list.find((l) => l.id === profileId);
      const prev = mine(before);
      const next = mine(await ranking());
      payload.points = Math.max(0, (next?.point ?? 0) - (prev?.point ?? 0));
      payload.rankBefore = prev && prev.point > 0 ? prev.rank : null;
      payload.rankAfter = next?.rank ?? null;
    }
    const { error: noticeError } = await admin
      .from("member_notices")
      .insert({ profile_id: profileId, kind: decision === "approve" ? "approved" : "rejected", payload });
    if (noticeError) throw new Error(noticeError.message);
  } catch (e) {
    console.error("[reviewCompletion] 처리는 됐지만 회원 안내를 만들지 못함:", e);
  }

  const route = payload.routeName ? `${payload.routeName} (${payload.grade})` : "완등 기록";
  after(() => sendPush(admin, [profileId], "review", {
    title: decision === "approve" ? "완등이 인증됐어요" : "완등 인증이 반려됐어요",
    body: decision === "approve" ? `${route}${payload.points ? ` · +${payload.points.toLocaleString("ko-KR")}점` : ""}` : `${route} · 기록을 확인해 주세요`,
    url: outdoor ? "/exercise/outdoor" : "/exercise",
    tag: `review-${logId}`,
  }));

  revalidatePath("/admin/completions");
  return { ok: true };
}
