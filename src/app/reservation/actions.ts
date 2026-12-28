"use server";

import { MAX_GUESTS, phoneDigits, reservationAt } from "@/lib/reservation";
import { createClient } from "@/lib/supabase/server";

export type ReservationInput = { date: string; time: string; guests: number; name: string; depositor: string; phone: string; agreed: boolean };

export async function reserve(input: ReservationInput): Promise<{ ok: true } | { ok: false; error: string }> {
  const fail = (error: string) => ({ ok: false as const, error });
  const name = String(input.name ?? "").trim();
  const depositor = String(input.depositor ?? "").trim() || name;
  const phone = phoneDigits(String(input.phone ?? ""));
  const at = reservationAt(String(input.date), String(input.time));
  if (!at) return fail("예약할 날짜와 시간을 다시 골라 주세요.");
  if (at.getTime() <= Date.now()) return fail("이미 지난 시간이에요. 다른 시간을 골라 주세요.");
  if (!Number.isInteger(input.guests) || input.guests < 1 || input.guests > MAX_GUESTS) return fail("인원수를 확인해 주세요.");
  if (!name) return fail("이름을 입력해 주세요.");
  if (name.length > 30 || depositor.length > 30) return fail("이름은 30자까지 입력할 수 있어요.");
  if (!phone) return fail("전화번호를 확인해 주세요.");
  if (input.agreed !== true) return fail("개인정보 수집과 이용에 동의해 주세요.");

  const supabase = await createClient();
  const { error } = await supabase.from("daily_reservations").insert({
    guest_name: name,
    depositor_name: depositor,
    guest_phone: phone,
    reserved_at: at.toISOString(),
    guest_count: input.guests,
    status: "pending",
  });
  if (error) {
    console.error("reserve", error.message);
    return fail("예약을 접수하지 못했어요. 잠시 후 다시 해주세요.");
  }
  return { ok: true };
}
