import { AdminFrame, AdminTitle } from "@/app/admin/AdminFrame";
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from "@/lib/supabase/server";
import { NoticeWriteForm } from "../NoticeWriteForm";
import type { DispatchVehicleOption, DispatchMemberOption } from "../DispatchManager";

export default async function AdminNoticeNewPage() {
  const userId = await requireAdminPage("/admin/notices/new");
  const supabase = await createClient();

  const { data: vehicleRows } = await supabase
    .from("member_vehicles")
    .select("id, model, seat_count, owner:profiles(name)");
  const vehicles: DispatchVehicleOption[] = (vehicleRows ?? []).map((v) => {
    const row = v as unknown as {
      id: string;
      model: string;
      seat_count: number;
      owner: { name: string } | { name: string }[] | null;
    };
    const owner = Array.isArray(row.owner) ? row.owner[0] : row.owner;
    return { id: row.id, model: row.model, seatCount: row.seat_count, ownerName: owner?.name ?? "" };
  });

  const { data: memberRows } = await supabase.from("profiles").select("id, name").order("name");
  const members: DispatchMemberOption[] = (memberRows ?? []).map((m) => ({ id: m.id, name: m.name }));

  return (
    <AdminFrame current="notices">
      <AdminTitle>공지 등록</AdminTitle>
      <NoticeWriteForm authorId={userId} vehicles={vehicles} members={members} />
    </AdminFrame>
  );
}
