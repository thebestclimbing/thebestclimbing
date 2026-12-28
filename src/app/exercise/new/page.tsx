import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getTodayISOKST } from "@/lib/date";
import { countsAsStamp, logStatus } from "@/lib/gamification/evaluate";
import { fetchAll, gradeOf, loadRoutes, seasonPoints, type Admin } from "@/lib/gamification/server";
import { outdoorRouteName } from "@/lib/climb-logs";
import { newLogHref } from "@/lib/new-log-href";
import { OUTDOOR_LOCATION_LABELS, OUTDOOR_WALL_TYPE_LABELS, WALL_TYPE_LABELS } from "@/types/database";
import type { OutdoorLocation, OutdoorWallType, WallType } from "@/types/database";
import LogForm, { type LogRoute } from "./LogForm";

type LogRow = { route_id: string; progress: number; is_completed: boolean; completion_requested: boolean; rejected_at: string | null };

/** 코스별 지난 기록과 완등 여부. 최근에 기록한 코스부터 */
async function loadMine(admin: Admin, table: "exercise_logs" | "outdoor_exercise_logs", profileId: string) {
  const columns = table === "exercise_logs" ? "route_id, progress:progress_hold_count" : "route_id:outdoor_route_id, progress:progress_clip_count";
  const rows = await fetchAll<LogRow>((a, b) =>
    admin
      .from(table)
      .select(`${columns}, is_completed, completion_requested, rejected_at`)
      .eq("profile_id", profileId)
      .order("created_at", { ascending: false })
      .order("id")
      .range(a, b)
  );
  const mine = new Map<string, { last: number; done: boolean }>();
  for (const r of rows) {
    const done = countsAsStamp(logStatus(r));
    const prev = mine.get(r.route_id);
    if (prev) prev.done ||= done;
    else mine.set(r.route_id, { last: r.progress, done });
  }
  return mine;
}

/** 참가 중인 이벤트의 코스 */
async function loadEventRoutes(admin: Admin, profileId: string) {
  const today = getTodayISOKST();
  const { data } = await admin
    .from("event_participants")
    .select("route_id, events!inner(status, start_date, end_date)")
    .eq("user_id", profileId)
    .not("route_id", "is", null)
    .eq("events.status", "active")
    .lte("events.start_date", today)
    .gte("events.end_date", today);
  return new Set((data ?? []).map((p) => p.route_id as string));
}

function byRecent(routes: LogRoute[], mine: Map<string, unknown>) {
  const order = new Map([...mine.keys()].map((id, i) => [id, i]));
  return routes.sort((a, b) => (order.get(a.id) ?? 1e9) - (order.get(b.id) ?? 1e9) || a.name.localeCompare(b.name, "ko"));
}

export default async function NewLogPage({ searchParams }: { searchParams: Promise<{ route?: string; kind?: string }> }) {
  const { route, kind } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const outdoorFirst = kind === "outdoor";
  if (!user) redirect(`/login?next=${encodeURIComponent(newLogHref({ route, kind: outdoorFirst ? "outdoor" : undefined }))}`);

  const admin = createAdminClient();
  type OutdoorRow = { id: string; outdoor_location: string; wall_type: string; grade_value: string; grade_detail: string; hold_color: string; clip_count: number };
  const [routes, outdoorRows, mine, outdoorMine, points, outdoorPoints, events] = await Promise.all([
    loadRoutes(admin),
    fetchAll<OutdoorRow>((a, b) =>
      admin.from("outdoor_routes").select("id, outdoor_location, wall_type, grade_value, grade_detail, hold_color, clip_count").order("id").range(a, b)
    ),
    loadMine(admin, "exercise_logs", user.id),
    loadMine(admin, "outdoor_exercise_logs", user.id),
    seasonPoints(admin, "indoor"),
    seasonPoints(admin, "outdoor"),
    loadEventRoutes(admin, user.id),
  ]);

  const indoor: LogRoute[] = routes.filter((r) => !r.archived_at).map((r) => ({
    id: r.id, name: r.name, grade: gradeOf(r), total: r.hold_count, stampKey: r.stamp_key,
    wall: WALL_TYPE_LABELS[r.wall_type as WallType] ?? r.wall_type, group: WALL_TYPE_LABELS[r.wall_type as WallType] ?? r.wall_type,
    point: points.get(r.id) ?? null, last: mine.get(r.id)?.last ?? null, done: mine.get(r.id)?.done ?? false, event: events.has(r.id),
  }));
  const outdoor: LogRoute[] = outdoorRows.map((r) => {
    const place = OUTDOOR_LOCATION_LABELS[r.outdoor_location as OutdoorLocation] ?? r.outdoor_location;
    return {
      id: r.id, name: outdoorRouteName(r), grade: gradeOf(r), total: r.clip_count, stampKey: null,
      wall: OUTDOOR_WALL_TYPE_LABELS[r.wall_type as OutdoorWallType] ?? r.wall_type, group: place,
      point: outdoorPoints.get(r.id) ?? null, last: outdoorMine.get(r.id)?.last ?? null, done: outdoorMine.get(r.id)?.done ?? false, event: false,
    };
  });

  return (
    <LogForm
      today={getTodayISOKST()}
      initialKind={outdoorFirst ? "outdoor" : "indoor"}
      initialRouteId={route ?? ""}
      routes={{ indoor: byRecent(indoor, mine), outdoor: byRecent(outdoor, outdoorMine) }}
      recent={{
        indoor: [...mine.keys()].filter((id) => indoor.some((r) => r.id === id)).slice(0, 3),
        outdoor: [...outdoorMine.keys()].filter((id) => outdoor.some((r) => r.id === id)).slice(0, 3),
      }}
    />
  );
}
