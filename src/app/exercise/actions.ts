"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { seasonCertifiedAt } from "@/lib/climb-logs";
import { roundTripsOf } from "@/lib/exercise-holds";
import { climbPoint } from "@/lib/season-score";
import { sendPush } from "@/lib/push/send";
import { isStackedSeason } from "@/lib/rankings";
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

/** 관리자에게 새 인증 요청을 알린다. 여러 건이 와도 휴대폰에는 마지막 하나만 남는다. */
function notifyRequest(admin: Admin, profileId: string, route: LogResult["route"]) {
  after(async () => {
    const { data } = await admin.from("profiles").select("name").eq("id", profileId).maybeSingle();
    await sendPush(admin, "admins", "request", { title: "새 완등 인증 요청", body: `${data?.name ?? "회원"} · ${route.name} (${route.grade})`, url: "/admin/completions", tag: "completion-request" });
  });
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

/** 이 날짜에 새로 남긴 기록이 점수가 쌓이는 시즌에 들어가는지 (DB의 set_exercise_log_season_id와 같은 기준) */
async function isStackedDate(admin: Admin, kind: LogKind, date: string): Promise<boolean> {
  const [year, month] = date.split("-").map(Number);
  const { data, error } = await admin
    .from("rank_seasons")
    .select("stack_points")
    .eq("rank_type", kind)
    .eq("year", year)
    .lte("start_month", month)
    .gte("end_month", month)
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.stack_points === true;
}

/** 시즌의 코스 점수. 시즌에 없는 코스면 null */
async function routePoint(admin: Admin, kind: LogKind, routeId: string, seasonId: string): Promise<number | null> {
  const { data } = await admin
    .from(kind === "outdoor" ? "outdoor_route_season_points" : "route_season_points")
    .select("rank_point")
    .eq("route_id", routeId)
    .eq("season_id", seasonId)
    .maybeSingle();
  return data?.rank_point ?? null;
}

/**
 * 운동일지 저장(새 기록/수정). 점수가 쌓이는 시즌(2027년부터)은 끝까지 간 기록마다 완등 인증을 바로 요청하고,
 * 그 전 시즌은 회원이 requestCompletion으로 따로 요청한다.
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
  const completed = isFullClimb(progress, route.total);
  let previous: Record<string, unknown> | null = null;
  if (input.logId) {
    const { data } = await admin.from(t.logs).select("*").eq("id", input.logId).eq("profile_id", profileId).maybeSingle();
    if (!data) return { ok: false, error: "기록을 찾을 수 없습니다." };
    previous = data;
  }
  // 시즌은 처음 저장할 때 운동일로 정해지고, 수정해도 바뀌지 않는다
  const stacked = previous ? await isStackedSeason(admin, String(previous.season_id)) : await isStackedDate(admin, kind, input.loggedAt);
  // 예전 시즌: 이미 인증을 기다리던 기록은 같은 코스의 완등으로 남아 있는 동안 요청을 유지한다
  const sameRoute = previous?.[t.routeId] === route.id;
  const requested = completed && (stacked || (sameRoute && previous?.completion_requested === true));
  // 점수에 곱하는 값이라 화면에서 받지 않고 직접 계산한다. 코스와 개수가 그대로면 예전에 직접 적은 횟수를 지킨다
  const roundTrips = sameRoute && previous?.[t.progress] === progress ? Number(previous.round_trip_count) : roundTripsOf(progress, route.total);
  const values = {
    [t.routeId]: route.id,
    [t.progress]: progress,
    attempt_count: clampInt(input.attempts, 1),
    is_round_trip: roundTrips > 0,
    round_trip_count: roundTrips,
    logged_at: input.loggedAt,
    completion_requested: requested,
    ...(typeof input.memo === "string" ? { memo: input.memo.trim().slice(0, 500) || null } : {}),
  };

  // 수정은 아직 승인되지 않은 내 기록만. 반려된 기록을 고쳐 저장하면 다시 요청할 수 있게 된다.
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
    kind, logId: saved.id, completed, route, progress, request: requested ? "pending" : "needed",
    stamp: null, points: null, climberType: null, achievements: [],
  };
  try {
    if (completed && !stacked && (await seasonCertifiedAt(admin, kind, profileId, route.id, saved.season_id))) {
      result.request = "certified";
      if (requested) await admin.from(t.logs).update({ completion_requested: false }).eq("id", saved.id).eq("is_completed", false);
    }
    const [{ data: profile }, points, sync] = await Promise.all([
      admin.from("profiles").select("climber_type").eq("id", profileId).single(),
      completed && result.request !== "certified" ? routePoint(admin, kind, route.id, saved.season_id) : null,
      kind === "indoor" ? syncChallenges(admin, profileId) : null,
    ]);
    result.climberType = (profile?.climber_type as ClimberType | null) ?? null;
    result.points = points == null ? null : climbPoint(points, roundTrips, stacked);
    if (sync) {
      result.achievements = sync.gained;
      if (completed) {
        const stamps = collectStamps(sync.logs);
        const mine = stamps.get(route.id)?.count ?? 0;
        const asking = result.request === "needed";
        result.stamp = {
          count: Math.max(1, asking ? mine + 1 : mine),
          collected: stamps.size + (asking && mine === 0 ? 1 : 0),
          total: visibleRoutes(sync.routes, stamps).length,
        };
      }
    }
  } catch (e) {
    console.error("[saveLog] 기록은 저장됐지만 챌린지 판정에 실패:", e);
  }
  if (result.request === "pending" && previous?.completion_requested !== true) notifyRequest(admin, profileId, route);
  revalidatePath(t.path);
  revalidatePath("/exercise/new");
  return { ok: true, result };
}

/** 끝까지 채운 기록의 완등 인증을 요청한다. 점수가 쌓이지 않는 시즌은 이미 인증받은 코스를 다시 요청할 필요가 없다. */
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
  if (!(await isStackedSeason(admin, String(log.season_id))) && await seasonCertifiedAt(admin, kind, profileId, loaded.route.id, log.season_id as string | null)) {
    return { ok: false, error: "이번 시즌에 이미 인증받은 코스예요." };
  }
  const { error } = await admin
    .from(t.logs)
    .update({ completion_requested: true, rejected_at: null })
    .eq("id", logId)
    .eq("profile_id", profileId)
    .eq("is_completed", false);
  if (error) return { ok: false, error: error.message };
  if (log.completion_requested !== true && log.is_completed !== true) notifyRequest(admin, profileId, loaded.route);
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
