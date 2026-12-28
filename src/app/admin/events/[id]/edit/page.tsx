import { AdminFrame, AdminTitle } from "@/app/admin/AdminFrame";
import { notFound } from 'next/navigation'
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from '@/lib/supabase/server'
import { EventForm } from '../../EventForm'

export default async function AdminEventEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  await requireAdminPage(`/admin/events/${id}/edit`);
  const supabase = await createClient()

  const [{ data: event }, { data: routes }, { data: eventRoutes }, { data: activeEvents }] = await Promise.all([
    supabase.from('events')
      .select('id, title, description, prize_description, mission_type, required_count, start_date, end_date, status')
      .eq('id', id).single(),
    supabase.from('routes').select('id, name, wall_type, grade_value, grade_detail').order('wall_type').order('grade_value'),
    supabase.from('event_routes').select('route_id, target_count').eq('event_id', id),
    supabase.from('events').select('id').eq('status', 'active').neq('id', id),
  ])

  if (!event) notFound()

  const activeEventIds = (activeEvents ?? []).map((e: { id: string }) => e.id)
  let busyRouteIds: string[] = []
  if (activeEventIds.length > 0) {
    const { data: busyRoutes } = await supabase.from('event_routes').select('route_id').in('event_id', activeEventIds)
    busyRouteIds = (busyRoutes ?? []).map((r: { route_id: string }) => r.route_id)
  }

  const initial = {
    ...event,
    mission_type: event.mission_type as 'route_completion' | 'hold_count',
    status: event.status as 'draft' | 'active' | 'ended',
    selectedRoutes: (eventRoutes ?? []).map((r) => ({ route_id: r.route_id, target_count: r.target_count ?? 0 })),
  }

  return (
    <AdminFrame current="notices">
      <AdminTitle>이벤트 수정</AdminTitle>
      <EventForm routes={routes ?? []} event={initial} busyRouteIds={busyRouteIds} />
    </AdminFrame>
  );
}
