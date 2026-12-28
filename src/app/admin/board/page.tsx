import { EmptyNote, ListCard, ListRow, smallButton } from "@/components/ui/kit";
import { AdminFrame, AdminTitle } from "../AdminFrame";
import Link from "next/link";
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from "@/lib/supabase/server";
import { formatDateKST } from "@/lib/date";
import { DeleteStoryButton } from "@/components/community/DeleteStoryButton";

type Row = {
  id: string;
  title: string;
  created_at: string;
  author: { id: string; name: string } | { id: string; name: string }[] | null;
};

function getAuthor(r: Row) {
  return Array.isArray(r.author) ? r.author[0] : r.author;
}

export default async function AdminBoardPage() {
  await requireAdminPage("/admin/board");
  const supabase = await createClient();

  const { data: posts, error } = await supabase
    .from("free_board_posts")
    .select(
      `
      id,
      title,
      created_at,
      author:profiles(id, name)
    `
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) throw error;

  return (
    <AdminFrame current="board">
      <AdminTitle note="최근 자유글 100개예요">게시판</AdminTitle>
      {!posts?.length ? <EmptyNote>등록된 글이 없어요</EmptyNote> : (
        <ListCard>
          {(posts as unknown as Row[]).map((row) => (
            <ListRow key={row.id} title={<Link href={`/board/${row.id}`} className="hover:text-[var(--primary)]">{row.title}</Link>} note={`${getAuthor(row)?.name ?? "-"} · ${formatDateKST(row.created_at)}`}>
              <Link href={`/admin/board/${row.id}/edit`} className={smallButton.soft}>수정</Link>
              <DeleteStoryButton kind="text" id={row.id} after="/admin/board" className={smallButton.danger} />
            </ListRow>
          ))}
        </ListCard>
      )}
    </AdminFrame>
  );
}
