import { EmptyNote, ListCard, ListRow, Tag } from "@/components/ui/kit";
import { AdminFrame, AdminTitle } from "../AdminFrame";
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from "@/lib/supabase/server";
import { WALL_TYPE_LABELS, OUTDOOR_WALL_TYPE_LABELS, OUTDOOR_LOCATION_LABELS, HOLD_COLOR_LABELS, formatGrade } from "@/types/database";
import type { GradeDetail, GradeValue, OutdoorLocation, OutdoorWallType, HoldColor } from "@/types/database";
import { CompletionReviewButtons } from "./CompletionReviewButtons";

export default async function AdminCompletionsPage() {
  await requireAdminPage("/admin/completions");
  const supabase = await createClient();

  const { data: logsRaw } = await supabase
    .from("exercise_logs")
    .select(
      `
      id,
      logged_at,
      completion_requested,
      is_completed,
      profile_id,
      route_id,
      profile:profiles(id, name),
      route:routes(id, name, wall_type, grade_value, grade_detail, hold_count)
    `
    )
    .eq("completion_requested", true)
    .eq("is_completed", false)
    .order("logged_at", { ascending: false });

  const { data: outdoorLogsRaw } = await supabase
    .from("outdoor_exercise_logs")
    .select(
      `
      id,
      logged_at,
      completion_requested,
      is_completed,
      profile_id,
      outdoor_route_id,
      profile:profiles(id, name),
      route:outdoor_routes(id, outdoor_location, wall_type, grade_value, grade_detail, hold_color, clip_count)
    `
    )
    .eq("completion_requested", true)
    .eq("is_completed", false)
    .order("logged_at", { ascending: false });

  type Row = {
    id: string;
    logged_at: string;
    completion_requested: boolean;
    is_completed: boolean;
    profile_id: string;
    route_id: string;
    profile: { id: string; name: string } | { id: string; name: string }[] | null;
    route:
      | { id: string; name: string; wall_type: string; grade_value: GradeValue; grade_detail: GradeDetail; hold_count: number }
      | { id: string; name: string; wall_type: string; grade_value: GradeValue; grade_detail: GradeDetail; hold_count: number }[];
  };
  const rows = ((logsRaw ?? []) as Row[]).map((r) => ({
    ...r,
    profile: Array.isArray(r.profile) ? r.profile[0] ?? null : r.profile,
    route: Array.isArray(r.route) ? r.route[0] : r.route,
    kind: "indoor" as const,
  }));

  type OutdoorRow = {
    id: string;
    logged_at: string;
    completion_requested: boolean;
    is_completed: boolean;
    profile_id: string;
    outdoor_route_id: string;
    profile: { id: string; name: string } | { id: string; name: string }[] | null;
    route:
      | { id: string; outdoor_location: OutdoorLocation; wall_type: string; grade_value: GradeValue; grade_detail: GradeDetail; hold_color: HoldColor; clip_count: number }
      | { id: string; outdoor_location: OutdoorLocation; wall_type: string; grade_value: GradeValue; grade_detail: GradeDetail; hold_color: HoldColor; clip_count: number }[];
  };
  const outdoorRows = ((outdoorLogsRaw ?? []) as OutdoorRow[]).map((r) => ({
    ...r,
    profile: Array.isArray(r.profile) ? r.profile[0] ?? null : r.profile,
    route: Array.isArray(r.route) ? r.route[0] : r.route,
    kind: "outdoor" as const,
  }));

  const allRows = [...rows, ...outdoorRows].sort((a, b) =>
    a.logged_at < b.logged_at ? 1 : a.logged_at > b.logged_at ? -1 : 0
  );

  return (
    <AdminFrame current="completions">
      <AdminTitle note="인증하면 점수가 반영되고, 인증하지 않으면 스탬프가 빠져요. 결과는 회원이 다음에 접속할 때 안내돼요.">완등 인증 {allRows.length}건</AdminTitle>
      {allRows.length === 0 ? <EmptyNote>기다리는 완등이 없어요</EmptyNote> : (
        <ListCard>
          {allRows.map((r) => {
            const grade = formatGrade(r.route.grade_value, r.route.grade_detail);
            const wall = r.kind === "indoor"
              ? WALL_TYPE_LABELS[r.route.wall_type as keyof typeof WALL_TYPE_LABELS] ?? r.route.wall_type
              : OUTDOOR_WALL_TYPE_LABELS[r.route.wall_type as OutdoorWallType] ?? r.route.wall_type;
            const name = r.kind === "indoor"
              ? r.route.name
              : `${OUTDOOR_LOCATION_LABELS[r.route.outdoor_location] ?? r.route.outdoor_location} ${HOLD_COLOR_LABELS[r.route.hold_color] ?? r.route.hold_color}`;
            return (
              <ListRow key={`${r.kind}-${r.id}`} title={`${r.profile?.name ?? "-"} · ${name}`} tags={<Tag muted={r.kind === "outdoor"}>{r.kind === "indoor" ? "실내" : "외벽"}</Tag>} note={`${r.logged_at} · ${wall} · ${grade}`}>
                <CompletionReviewButtons logId={r.id} kind={r.kind} />
              </ListRow>
            );
          })}
        </ListCard>
      )}
    </AdminFrame>
  );
}
