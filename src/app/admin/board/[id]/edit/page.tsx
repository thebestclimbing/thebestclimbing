import { AdminFrame, AdminTitle } from "../../../AdminFrame";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from "@/lib/supabase/server";
import BoardEditForm from "./BoardEditForm";

export default async function AdminBoardEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdminPage(`/admin/board/${id}/edit`);
  const supabase = await createClient();

  const { data: post, error } = await supabase
    .from("free_board_posts")
    .select("id, title, body")
    .eq("id", id)
    .single();

  if (error || !post) notFound();

  return (
    <AdminFrame current="board">
      <AdminTitle>자유글 수정</AdminTitle>
      <BoardEditForm post={post} />
    </AdminFrame>
  );
}
