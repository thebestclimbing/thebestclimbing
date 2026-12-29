import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from "@/lib/supabase/server";
import { loadFormulaSeasons } from "../../formula-seasons";
import RouteForm from "../../RouteForm";

export default async function AdminRouteEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdminPage(`/admin/routes/${id}/edit`);
  const supabase = await createClient();
  const { data: route } = await supabase
    .from("routes")
    .select("id, wall_type, grade_value, grade_detail, name, hold_count, motion_key, stamp_key")
    .eq("id", id)
    .maybeSingle();
  if (!route) notFound();
  return <RouteForm route={route} seasons={await loadFormulaSeasons()} />;
}
