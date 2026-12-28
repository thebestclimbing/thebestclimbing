import { button, EmptyNote, ListCard, ListRow, smallButton, Tag } from "@/components/ui/kit";
import { AdminFrame, AdminTitle, NewsTabs } from "../AdminFrame";
import { DeleteButton } from "../DeleteButton";
import Link from "next/link";
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from "@/lib/supabase/server";
import { formatDateKST } from "@/lib/date";

export default async function AdminNoticesPage() {
  await requireAdminPage("/admin/notices");
  const supabase = await createClient();

  const { data: notices, error } = await supabase
    .from("notices")
    .select("id, title, popup_yn, notice_type, created_at")
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (
    <AdminFrame current="notices">
      <NewsTabs current="notices" />
      <AdminTitle action={<Link href="/admin/notices/new" className={`${button.primary} w-auto! px-6`}>공지 등록</Link>}>공지 {notices.length}개</AdminTitle>
      {notices.length === 0 ? <EmptyNote>등록된 공지가 없어요</EmptyNote> : (
        <ListCard>
          {notices.map((n) => (
            <ListRow key={n.id} title={<Link href={`/notice/${n.id}`} className="hover:text-[var(--primary)]">{n.title}</Link>}
              tags={<><Tag muted={n.notice_type === "등반공지"}>{n.notice_type ?? "센터공지"}</Tag>{n.popup_yn === "Y" && <Tag>팝업</Tag>}</>}
              note={formatDateKST(n.created_at)}>
              <Link href={`/admin/notices/${n.id}/edit`} className={smallButton.soft}>수정</Link>
              <DeleteButton table="notices" id={n.id} confirmText="이 공지를 삭제할까요?" />
            </ListRow>
          ))}
        </ListCard>
      )}
    </AdminFrame>
  );
}
