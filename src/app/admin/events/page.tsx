import { button, EmptyNote, ListCard, ListRow, smallButton, Tag } from "@/components/ui/kit";
import { AdminFrame, AdminTitle, NewsTabs } from "../AdminFrame";
import { DeleteButton } from "../DeleteButton";
import Link from 'next/link'
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from '@/lib/supabase/server'

export default async function AdminEventsPage() {
  await requireAdminPage("/admin/events");
  const supabase = await createClient()

  const { data: events } = await supabase
    .from('events')
    .select('id, title, mission_type, start_date, end_date, status, created_at')
    .order('created_at', { ascending: false })

  const statusLabel = (s: string) =>
    s === 'active' ? '진행중' : s === 'ended' ? '종료' : '임시저장'

  return (
    <AdminFrame current="notices">
      <NewsTabs current="events" />
      <AdminTitle action={<Link href="/admin/events/new" className={`${button.primary} w-auto! px-6`}>이벤트 등록</Link>}>이벤트 {events?.length ?? 0}개</AdminTitle>
      {!events?.length ? <EmptyNote>등록된 이벤트가 없어요</EmptyNote> : (
        <ListCard>
          {events.map((e) => (
            <ListRow key={e.id} title={e.title} tags={<Tag muted={e.status !== "active"}>{statusLabel(e.status)}</Tag>} note={`${e.mission_type === "route_completion" ? "루트 완등" : "홀드 수"} · ${e.start_date} ~ ${e.end_date}`}>
              <Link href={`/admin/events/${e.id}/achievements`} className={smallButton.muted}>달성자</Link>
              <Link href={`/admin/events/${e.id}/edit`} className={smallButton.soft}>수정</Link>
              <DeleteButton table="events" id={e.id} confirmText="이 이벤트를 삭제할까요?" />
            </ListRow>
          ))}
        </ListCard>
      )}
    </AdminFrame>
  );
}
