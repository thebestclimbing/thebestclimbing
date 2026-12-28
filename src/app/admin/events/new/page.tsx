import { AdminFrame, AdminTitle } from "@/app/admin/AdminFrame";
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from '@/lib/supabase/server'
import { EventForm } from '../EventForm'

export default async function AdminEventNewPage() {
  await requireAdminPage("/admin/events/new");
  const supabase = await createClient()

  const [{ data: routes }, { data: activeEvents }] = await Promise.all([
    supabase.from('routes').select('id, name, wall_type, grade_value, grade_detail').order('wall_type').order('grade_value'),
    supabase.from('events').select('id').eq('status', 'active'),
  ])
  const activeEventIds = (activeEvents ?? []).map((e: { id: string }) => e.id)
  let busyRouteIds: string[] = []
  if (activeEventIds.length > 0) {
    const { data: busyRoutes } = await supabase.from('event_routes').select('route_id').in('event_id', activeEventIds)
    busyRouteIds = (busyRoutes ?? []).map((r: { route_id: string }) => r.route_id)
  }

  return (
    <AdminFrame current="notices">
      <AdminTitle>이벤트 등록</AdminTitle>
      <EventForm routes={routes ?? []} busyRouteIds={busyRouteIds} />
    </AdminFrame>
  );
}
