import { NextResponse } from "next/server";
import { getTodayISOKST } from "@/lib/date";
import { addDays, membershipMessage, REMIND_DAYS } from "@/lib/push/membership";
import { pushPublicKey, sendPush } from "@/lib/push/send";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GET /api/cron/membership — 매일 오전에 Vercel Cron이 부른다 (vercel.json).
 * 회원권 마지막 이용일이 일주일 뒤이거나 내일인 회원에게 알린다. 정지 중인 회원은 뺀다.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!pushPublicKey()) return NextResponse.json({ skipped: "no push key" });

  const admin = createAdminClient();
  const today = getTodayISOKST();
  const ends = REMIND_DAYS.map((days) => ({ days, end: addDays(today, days) }));
  const { data, error } = await admin.from("profiles").select("id, membership_end, membership_paused").in("membership_end", ends.map((e) => e.end));
  if (error) {
    console.error("[cron/membership]", error);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }

  // Vercel이 같은 작업을 두 번 부를 수 있어, 그날 먼저 표시한 쪽만 보낸다
  const { error: claimError } = await admin.from("push_daily_runs").insert({ run_on: today });
  if (claimError) {
    if (claimError.code === "23505") return NextResponse.json({ skipped: "already sent today" });
    console.error("[cron/membership]", claimError);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }

  const sent = await Promise.all(ends.map(({ days, end }) => {
    const ids = data.filter((p) => p.membership_end === end && p.membership_paused !== true).map((p) => p.id as string);
    return ids.length > 0 ? sendPush(admin, ids, "membership", membershipMessage(days, end)) : 0;
  }));
  return NextResponse.json({ sent: Object.fromEntries(ends.map((e, i) => [e.end, sent[i]])) });
}
