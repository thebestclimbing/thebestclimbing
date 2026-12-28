import { AdminFrame, AdminTitle } from "../AdminFrame";
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from "@/lib/supabase/server";
import { AttendanceTableWithSearch } from "./AttendanceTableWithSearch";

export default async function AdminAttendancePage() {
  await requireAdminPage("/admin/attendance");
  const supabase = await createClient();

  const { data: attendances, error } = await supabase
    .from("attendances")
    .select(
      `
      id,
      attended_at,
      checked_at,
      profile:profiles(id, name, phone_tail4)
    `
    )
    .order("checked_at", { ascending: false })
    .limit(200);

  if (error) throw error;

  return (
    <AdminFrame current="attendance">
      <AdminTitle note="최근 출석 200건에서 찾아요">출석</AdminTitle>
      <AttendanceTableWithSearch attendances={attendances ?? []} />
    </AdminFrame>
  );
}
