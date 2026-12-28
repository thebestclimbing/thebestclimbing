import { AdminFrame, AdminTitle } from "@/app/admin/AdminFrame";
import { button, EmptyNote, ListCard, ListRow } from "@/components/ui/kit";
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchAll } from "@/lib/supabase/fetch-all";
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from '@/lib/supabase/server'
import { RewardButton } from './RewardButton'

export default async function AchievementsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  await requireAdminPage(`/admin/events/${id}/achievements`);
  const supabase = await createClient()

  const { data: event } = await supabase
    .from('events')
    .select('id, title, mission_type, required_count, start_date, end_date')
    .eq('id', id)
    .single()

  if (!event) notFound()

  const progressMap: Record<string, number> = {}

  if (event.mission_type === 'route_completion') {
    const { data: eventRoutes } = await supabase
      .from('event_routes')
      .select('route_id')
      .eq('event_id', id)
    const routeIds = (eventRoutes ?? []).map((r: { route_id: string }) => r.route_id)

    if (routeIds.length > 0) {
      const logs = await fetchAll<{ profile_id: string; route_id: string }>((a, b) => supabase
        .from('exercise_logs')
        .select('profile_id, route_id')
        .in('route_id', routeIds)
        .eq('is_completed', true)
        .gte('logged_at', event.start_date)
        .lte('logged_at', `${event.end_date}T23:59:59`)
        .order('id')
        .range(a, b))

      const setMap: Record<string, Set<string>> = {}
      for (const log of logs) {
        if (!setMap[log.profile_id]) setMap[log.profile_id] = new Set()
        setMap[log.profile_id].add(log.route_id)
      }
      for (const [uid, set] of Object.entries(setMap)) {
        progressMap[uid] = set.size
      }
    }
  } else {
    const logs = await fetchAll<{ profile_id: string }>((a, b) => supabase
      .from('exercise_logs')
      .select('profile_id')
      .eq('is_completed', true)
      .gte('logged_at', event.start_date)
      .lte('logged_at', `${event.end_date}T23:59:59`)
      .order('id')
      .range(a, b))

    for (const log of logs) {
      progressMap[log.profile_id] = (progressMap[log.profile_id] || 0) + 1
    }
  }

  const achieverIds = Object.entries(progressMap)
    .filter(([, count]) => count >= event.required_count)
    .map(([uid]) => uid)

  const [{ data: members }, { data: rewardLogs }] = await Promise.all([
    achieverIds.length > 0
      ? supabase.from('profiles').select('id, name').in('id', achieverIds)
      : { data: [] as { id: string; name: string }[] },
    supabase.from('event_reward_logs').select('user_id').eq('event_id', id),
  ])

  const rewardedSet = new Set((rewardLogs ?? []).map((r: { user_id: string }) => r.user_id))

  return (
    <AdminFrame current="notices">
      <AdminTitle note={`${event.required_count}${event.mission_type === "route_completion" ? "개 루트 완등" : "회 완등"}하면 달성 · ${event.start_date} ~ ${event.end_date}`}>{event.title}</AdminTitle>
      <h2 className="mb-3 text-[18px] font-semibold text-[var(--chalk)]">달성자 {achieverIds.length}명</h2>
      {achieverIds.length === 0 ? <EmptyNote>아직 달성한 회원이 없어요</EmptyNote> : (
        <ListCard>
          {(members ?? []).map((member) => (
            <ListRow key={member.id} title={member.name} note={`${progressMap[member.id]} / ${event.required_count}`}>
              <RewardButton eventId={id} userId={member.id} isRewarded={rewardedSet.has(member.id)} />
            </ListRow>
          ))}
        </ListCard>
      )}
      <Link href="/admin/events" className={`${button.ghost} mt-3`}>목록으로</Link>
    </AdminFrame>
  );
}
