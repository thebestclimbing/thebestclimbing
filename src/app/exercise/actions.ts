"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { collectStamps, isFullClimb } from "@/lib/gamification/evaluate";
import { gradeOf, requestResync, revokeBrokenChallenges, syncChallenges, visibleRoutes, type Admin, type RouteInfo } from "@/lib/gamification/server";
import type { LogKind, LogResult, SaveLogInput, SaveLogResponse } from "@/lib/gamification/types";
import { HOLD_COLOR_LABELS, OUTDOOR_LOCATION_LABELS } from "@/types/database";
import type { ClimberType, HoldColor, OutdoorLocation } from "@/types/database";

type ActionResult = { ok: true } | { ok: false; error: string };

const APPROVED_LOCK = "인증된 완등 기록은 메모만 수정할 수 있어요.";

const TABLES = {
  indoor: { logs: "exercise_logs", routes: "routes", routeId: "route_id", progress: "progress_hold_count", path: "/exercise" },
  outdoor: { logs: "outdoor_exercise_logs", routes: "outdoor_routes", routeId: "outdoor_route_id", progress: "progress_clip_count", path: "/exercise/outdoor" },
} as const;

const tableFor = (kind: LogKind) => (kind === "outdoor" ? TABLES.outdoor : TABLES.indoor);

async function requireUser(): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

const clampInt = (value: unknown, min: number, max = 9999) => {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};

type LoadedRoute = { route: LogResult["route"]; archived: boolean };

async function loadRoute(admin: Admin, kind: LogKind, routeId: string): Promise<LoadedRoute | null> {
  if (kind === "outdoor") {
    const { data } = await admin
      .from("outdoor_routes")
      .select("id, outdoor_location, hold_color, grade_value, grade_detail, clip_count")
      .eq("id", routeId)
      .maybeSingle();
    if (!data) return null;
    const location = OUTDOOR_LOCATION_LABELS[data.outdoor_location as OutdoorLocation] ?? data.outdoor_location;
    const color = HOLD_COLOR_LABELS[data.hold_color as HoldColor] ?? data.hold_color;
    return {
      route: { id: data.id, name: `${location} ${color}`, grade: gradeOf(data), total: data.clip_count, motionKey: null, stampKey: null },
      archived: false,
    };
  }
  const { data } = await admin
    .from("routes")
    .select("id, name, grade_value, grade_detail, hold_count, motion_key, stamp_key, archived_at")
    .eq("id", routeId)
    .maybeSingle();
  if (!data) return null;
  const r = data as RouteInfo;
  return {
    route: { id: r.id, name: r.name, grade: gradeOf(r), total: r.hold_count, motionKey: r.motion_key, stampKey: r.stamp_key },
    archived: r.archived_at != null,
  };
}

/** 이번 시즌에 처음 완등한 코스면 받을 점수, 이미 완등했으면 null */
async function pendingPoints(admin: Admin, kind: LogKind, profileId: string, routeId: string, seasonId: string): Promise<number | null> {
  const t = tableFor(kind);
  const [{ count }, { data: point }] = await Promise.all([
    admin
      .from(t.logs)
      .select("id", { count: "exact", head: true })
      .eq("profile_id", profileId)
      .eq(t.routeId, routeId)
      .eq("season_id", seasonId)
      .eq("is_completed", true),
    admin
      .from(kind === "outdoor" ? "outdoor_route_season_points" : "route_season_points")
      .select("rank_point")
      .eq("route_id", routeId)
      .eq("season_id", seasonId)
      .maybeSingle(),
  ]);
  return count ? null : (point?.rank_point ?? null);
}

/**
 * 운동일지 저장(새 기록/수정). 홀드를 끝까지 채웠으면 자동으로 완등 인증 대기 상태가 된다.
 * 기록 저장이 끝난 뒤의 챌린지 판정이 실패해도 저장은 유지된다.
 */
export async function saveLog(kind: LogKind, input: SaveLogInput): Promise<SaveLogResponse> {
  const profileId = await requireUser();
  if (!profileId) return { ok: false, error: "로그인이 필요합니다." };
  if (!input?.routeId) return { ok: false, error: "코스를 선택해 주세요." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.loggedAt) || Number.isNaN(Date.parse(input.loggedAt))) {
    return { ok: false, error: "운동일을 확인해 주세요." };
  }

  const t = tableFor(kind);
  let admin: Admin;
  try {
    admin = createAdminClient();
  } catch {
    return { ok: false, error: "서버 설정이 되어 있지 않습니다. (SUPABASE_SERVICE_ROLE_KEY)" };
  }

  const loaded = await loadRoute(admin, kind, input.routeId);
  if (!loaded) return { ok: false, error: "코스를 찾을 수 없습니다." };
  if (loaded.archived && !input.logId) return { ok: false, error: "보관된 코스에는 새 기록을 남길 수 없습니다." };
  const { route } = loaded;

  const progress = clampInt(input.progress, 0);
  const roundTrips = clampInt(input.roundTrips, 0);
  const completed = isFullClimb(progress, route.total);
  const values = {
    [t.routeId]: route.id,
    [t.progress]: progress,
    attempt_count: clampInt(input.attempts, 1),
    is_round_trip: roundTrips > 0,
    round_trip_count: roundTrips,
    logged_at: input.loggedAt,
    completion_requested: completed,
    ...(typeof input.memo === "string" ? { memo: input.memo.trim().slice(0, 500) || null } : {}),
  };

  // 수정은 아직 승인되지 않은 내 기록만. 반려된 기록을 다시 저장하면 재요청이 된다.
  const query = input.logId
    ? admin
        .from(t.logs)
        .update({ ...values, rejected_at: null })
        .eq("id", input.logId)
        .eq("profile_id", profileId)
        .eq("is_completed", false)
    : admin.from(t.logs).insert({ ...values, profile_id: profileId, is_completed: false });
  const { data: saved, error } = await query.select("id, season_id").maybeSingle();
  if (error) {
    const noSeason = error.code === "23502" && error.message.includes("season_id");
    return { ok: false, error: noSeason ? "해당 날짜의 시즌이 아직 등록되지 않았습니다." : error.message };
  }
  if (!saved) return { ok: false, error: APPROVED_LOCK };

  const result: LogResult = {
    kind, logId: saved.id, completed, route, progress,
    stamp: null, points: null, climberType: null, achievements: [],
  };
  try {
    const [{ data: profile }, points, sync] = await Promise.all([
      admin.from("profiles").select("climber_type").eq("id", profileId).single(),
      completed ? pendingPoints(admin, kind, profileId, route.id, saved.season_id) : null,
      kind === "indoor" ? syncChallenges(admin, profileId) : null,
    ]);
    result.climberType = (profile?.climber_type as ClimberType | null) ?? null;
    result.points = points;
    if (sync) {
      result.achievements = sync.gained;
      if (completed) {
        const stamps = collectStamps(sync.logs);
        result.stamp = {
          count: stamps.get(route.id)?.count ?? 1,
          collected: stamps.size,
          total: visibleRoutes(sync.routes, stamps).length,
        };
      }
    }
  } catch (e) {
    console.error("[saveLog] 기록은 저장됐지만 챌린지 판정에 실패:", e);
  }
  revalidatePath(t.path);
  revalidatePath("/exercise/new");
  return { ok: true, result };
}

/** 새 흐름 이전에 남긴 기록처럼, 끝까지 채웠지만 아직 요청하지 않은 완등의 인증을 요청한다. */
export async function requestCompletion(kind: LogKind, logId: string): Promise<ActionResult> {
  const profileId = await requireUser();
  if (!profileId) return { ok: false, error: "로그인이 필요합니다." };
  const t = tableFor(kind);
  const admin = createAdminClient();
  const { data } = await admin.from(t.logs).select("*").eq("id", logId).eq("profile_id", profileId).maybeSingle();
  if (!data) return { ok: false, error: "기록을 찾을 수 없습니다." };
  const log = data as Record<string, unknown>;
  const loaded = await loadRoute(admin, kind, String(log[t.routeId]));
  if (!loaded || !isFullClimb(Number(log[t.progress]), loaded.route.total)) {
    return { ok: false, error: "끝까지 채운 기록만 인증을 요청할 수 있어요." };
  }
  const { error } = await admin
    .from(t.logs)
    .update({ completion_requested: true, rejected_at: null })
    .eq("id", logId)
    .eq("profile_id", profileId)
    .eq("is_completed", false);
  if (error) return { ok: false, error: error.message };
  if (kind === "indoor") await requestResync(admin, profileId);
  revalidatePath(t.path);
  return { ok: true };
}

export async function deleteLog(kind: LogKind, logId: string): Promise<ActionResult> {
  const profileId = await requireUser();
  if (!profileId) return { ok: false, error: "로그인이 필요합니다." };
  const t = tableFor(kind);
  const admin = createAdminClient();
  const { data, error } = await admin
    .from(t.logs)
    .delete()
    .eq("id", logId)
    .eq("profile_id", profileId)
    .eq("is_completed", false)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "인증된 완등 기록은 삭제할 수 없어요." };
  if (kind === "indoor") await revokeBrokenChallenges(admin, profileId).catch((e) => console.error("[deleteLog]", e));
  revalidatePath(t.path);
  return { ok: true };
}

/** 메모는 인증된 기록이라도 고칠 수 있다. */
export async function updateMemo(kind: LogKind, logId: string, memo: string): Promise<ActionResult> {
  const profileId = await requireUser();
  if (!profileId) return { ok: false, error: "로그인이 필요합니다." };
  const t = tableFor(kind);
  const { data, error } = await createAdminClient()
    .from(t.logs)
    .update({ memo: String(memo ?? "").trim().slice(0, 500) || null })
    .eq("id", logId)
    .eq("profile_id", profileId)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "기록을 찾을 수 없습니다." };
  revalidatePath(t.path);
  return { ok: true };
}
