import { EmptyNote, ListCard, ListRow } from "@/components/ui/kit";
import { AdminFrame, AdminTitle } from "../AdminFrame";
import { requireAdminPage } from "@/lib/require-admin";
import { createClient } from "@/lib/supabase/server";
import { formatDateTimeKST } from "@/lib/date";
import { formatPhone } from "@/lib/format";
import ReservationConfirmButton from "./ReservationConfirmButton";

type Reservation = { id: string; guest_name: string; depositor_name: string; guest_phone: string | null; reserved_at: string; guest_count: number };

function ReservationRow({ r, children }: { r: Reservation; children?: React.ReactNode }) {
  return (
    <ListRow
      title={r.guest_name}
      tags={<span className="shrink-0 text-[13px] font-normal text-[var(--chalk-muted)]">{r.guest_count}명 · 입금자 {r.depositor_name}</span>}
      note={<>{formatDateTimeKST(r.reserved_at)}{r.guest_phone && <> · <a href={`tel:${r.guest_phone}`} className="font-semibold text-[var(--primary)]">{formatPhone(r.guest_phone)}</a></>}</>}
    >{children}</ListRow>
  );
}

export default async function AdminReservationsPage() {
  await requireAdminPage("/admin/reservations");
  const supabase = await createClient();

  const { data: pending, error } = await supabase
    .from("daily_reservations")
    .select("id, guest_name, depositor_name, guest_phone, reserved_at, guest_count, status, created_at")
    .eq("status", "pending")
    .order("reserved_at", { ascending: true });

  const { data: confirmed } = await supabase
    .from("daily_reservations")
    .select("id, guest_name, depositor_name, guest_phone, reserved_at, guest_count, status, created_at")
    .eq("status", "confirmed")
    .order("reserved_at", { ascending: false })
    .limit(20);

  if (error) throw error;

  return (
    <AdminFrame current="reservations">
      <AdminTitle note="입금을 확인한 뒤 예약완료를 눌러 주세요">예약</AdminTitle>
      <h2 className="mb-3 text-[18px] font-semibold text-[var(--chalk)]">예약중 {pending.length}건</h2>
      {pending.length === 0 ? <EmptyNote>예약중인 건이 없어요</EmptyNote> : (
        <ListCard>{pending.map((r) => <ReservationRow key={r.id} r={r}><ReservationConfirmButton reservationId={r.id} /></ReservationRow>)}</ListCard>
      )}
      <h2 className="mb-3 mt-8 text-[18px] font-semibold text-[var(--chalk)]">예약완료 <span className="text-[13px] font-normal text-[var(--chalk-muted)]">최근 20건</span></h2>
      {!confirmed?.length ? <EmptyNote>예약완료 건이 없어요</EmptyNote> : <ListCard>{confirmed.map((r) => <ReservationRow key={r.id} r={r} />)}</ListCard>}
    </AdminFrame>
  );
}
