import { AdminFrame, AdminTitle } from "@/app/admin/AdminFrame";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from "@/lib/supabase/server";
import { NoticeWriteForm } from "../../NoticeWriteForm";
import type { DispatchVehicleOption, DispatchMemberOption, DispatchEntry } from "../../DispatchManager";

export default async function AdminNoticeEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const userId = await requireAdminPage(`/admin/notices/${id}/edit`);
  const supabase = await createClient();

  const { data: notice, error } = await supabase
    .from("notices")
    .select("id, title, body, popup_yn, notice_type")
    .eq("id", id)
    .single();

  if (error || !notice) notFound();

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

  const { data: dispatchRows } = await supabase
    .from("notice_dispatches")
    .select("vehicle_id, passengers:dispatch_passengers(profile_id)")
    .eq("notice_id", id);
  const initialDispatches: DispatchEntry[] = (dispatchRows ?? []).map((d) => {
    const row = d as unknown as { vehicle_id: string; passengers: { profile_id: string }[] | null };
    return { vehicleId: row.vehicle_id, passengerIds: (row.passengers ?? []).map((p) => p.profile_id) };
  });

  return (
    <AdminFrame current="notices">
      <AdminTitle>공지 수정</AdminTitle>
      <NoticeWriteForm authorId={userId} notice={notice} vehicles={vehicles} members={members} initialDispatches={initialDispatches} />
    </AdminFrame>
  );
}
