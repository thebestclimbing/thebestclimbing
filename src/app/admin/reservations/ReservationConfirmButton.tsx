"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { smallButton } from "@/components/ui/kit";

export default function ReservationConfirmButton({
  reservationId,
}: {
  reservationId: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleConfirm() {
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("daily_reservations")
      .update({ status: "confirmed" })
      .eq("id", reservationId);
    setLoading(false);
    if (error) return window.alert(error.message);
    router.refresh();
  }

  return <button type="button" onClick={handleConfirm} disabled={loading} className={smallButton.primary}>{loading ? "처리 중..." : "예약완료"}</button>;
}
