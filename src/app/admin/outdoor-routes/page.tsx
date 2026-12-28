import { EmptyNote, ListCard, ListRow, smallButton } from "@/components/ui/kit";
import { AdminFrame, AdminTitle } from "../AdminFrame";
import { DeleteButton } from "../DeleteButton";
import Link from "next/link";
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from "@/lib/supabase/server";
import {
  OUTDOOR_LOCATION_LABELS,
  OUTDOOR_WALL_TYPE_LABELS,
  HOLD_COLOR_LABELS,
  formatGrade,
} from "@/types/database";
import type { GradeDetail, GradeValue, OutdoorWallType, OutdoorLocation, HoldColor } from "@/types/database";
import OutdoorRouteForm from "./OutdoorRouteForm";

export default async function AdminOutdoorRoutesPage() {
  await requireAdminPage("/admin/outdoor-routes");
  const supabase = await createClient();

  const { data: routes, error } = await supabase
    .from("outdoor_routes")
    .select("id, outdoor_location, wall_type, grade_value, grade_detail, hold_color, rank_point, clip_count, created_at")
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (
    <AdminFrame current="outdoor-routes">
      <AdminTitle>외벽문제 {routes.length}개</AdminTitle>
      <OutdoorRouteForm />
      <div className="mt-5">
        {routes.length === 0 ? <EmptyNote>등록된 문제가 없어요</EmptyNote> : (
          <ListCard>
            {routes.map((r) => {
              const location = OUTDOOR_LOCATION_LABELS[r.outdoor_location as OutdoorLocation] ?? r.outdoor_location;
              const wall = OUTDOOR_WALL_TYPE_LABELS[r.wall_type as OutdoorWallType] ?? r.wall_type;
              const grade = formatGrade(r.grade_value as GradeValue, r.grade_detail as GradeDetail);
              const color = HOLD_COLOR_LABELS[r.hold_color as HoldColor] ?? r.hold_color;
              return (
                <ListRow key={r.id} title={`${location} ${color} ${grade}`} note={`${wall} · 클립 ${r.clip_count ?? "-"}개 · ${r.rank_point ?? "-"}점`}>
                  <Link href={`/admin/outdoor-routes/${r.id}/edit`} className={smallButton.soft}>수정</Link>
                  <DeleteButton table="outdoor_routes" id={r.id} confirmText={`"${location} ${wall} ${grade} ${color}" 문제를 삭제할까요?`} blockedText="운동일지 기록이 있어 삭제할 수 없습니다." />
                </ListRow>
              );
            })}
          </ListCard>
        )}
      </div>
    </AdminFrame>
  );
}
