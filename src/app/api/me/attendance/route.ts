import { NextResponse } from "next/server";
import { recordAttendance } from "@/lib/attendance";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** POST /api/me/attendance — 로그인한 본인의 오늘 출석 */
export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  const res = await recordAttendance(createAdminClient(), user.id);
  return res.ok ? NextResponse.json(res.result) : NextResponse.json({ error: res.error }, { status: res.status });
}
