import { NextResponse } from "next/server";
import { recordAttendance } from "@/lib/attendance";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * POST /api/attendance
 * body: { tail4: string, profileId: string }
 * 출석 등록 (로그인 불필요, 센터 출석 화면용)
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { tail4?: unknown; profileId?: unknown } | null;
  const tail4 = String(body?.tail4 ?? "").trim();
  const profileId = body?.profileId;
  if (!/^\d{4}$/.test(tail4)) return NextResponse.json({ error: "전화번호 뒤 4자리를 눌러 주세요." }, { status: 400 });
  if (!profileId || typeof profileId !== "string") return NextResponse.json({ error: "회원을 선택해 주세요." }, { status: 400 });

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json({ error: "출석 등록 설정이 되어 있지 않습니다. (SUPABASE_SERVICE_ROLE_KEY)" }, { status: 500 });
  }

  const { data: profiles, error } = await admin.rpc("get_profiles_for_attendance", { p_tail4: tail4 });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!((profiles ?? []) as { id: string }[]).some((p) => p.id === profileId)) {
    return NextResponse.json({ error: "번호와 회원이 맞지 않아요. 다시 눌러 주세요." }, { status: 400 });
  }
  const res = await recordAttendance(admin, profileId);
  return res.ok ? NextResponse.json(res.result) : NextResponse.json({ error: res.error }, { status: res.status });
}
