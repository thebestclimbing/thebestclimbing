import { AdminFrame, AdminTitle } from "@/app/admin/AdminFrame";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from "@/lib/supabase/server";
import OutdoorRouteForm from "../../OutdoorRouteForm";

export default async function AdminOutdoorRouteEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdminPage(`/admin/outdoor-routes/${id}/edit`);
  const supabase = await createClient();

  const { data: route, error } = await supabase
    .from("outdoor_routes")
    .select("id, outdoor_location, wall_type, grade_value, grade_detail, hold_color, rank_point, clip_count")
    .eq("id", id)
    .single();

  if (error || !route) notFound();

  return (
    <AdminFrame current="outdoor-routes">
      <AdminTitle>외벽문제 수정</AdminTitle>
      <OutdoorRouteForm route={route} />
    </AdminFrame>
  );
}
