import { button } from "@/components/ui/kit";
import { AdminFrame, AdminTitle } from "../AdminFrame";
import Link from "next/link";
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from "@/lib/supabase/server";
import { MembersTableWithSearch } from "./MembersTableWithSearch";

export default async function AdminMembersPage() {
  const userId = await requireAdminPage("/admin/members");
  const supabase = await createClient();

  const { data: profiles, error } = await supabase.rpc(
    "get_admin_members_with_latest_attendance"
  );

  if (error) throw error;

  return (
    <AdminFrame current="members">
      <AdminTitle action={<Link href="/admin/members/new" className={`${button.primary} w-auto! px-6`}>회원 등록</Link>}>회원 {profiles?.length ?? 0}명</AdminTitle>
      <MembersTableWithSearch profiles={profiles ?? []} currentUserId={userId} />
    </AdminFrame>
  );
}
