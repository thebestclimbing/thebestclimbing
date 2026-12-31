import { NextResponse } from "next/server";
import { getMemberBadges } from "@/lib/gamification/server";
import { maskNames } from "@/lib/mask-name";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GET /api/attendance/profiles?tail4=1234
 * 전화 뒷4자리가 같은 회원 (로그인 불필요, 센터 출석 화면용).
 * 누구나 부를 수 있으므로 이름은 가리고 전화번호와 회원권은 내보내지 않는다.
 */
export async function GET(request: Request) {
  const tail4 = new URL(request.url).searchParams.get("tail4")?.trim() ?? "";
  if (!/^\d{4}$/.test(tail4)) return NextResponse.json({ error: "전화번호 뒤 4자리를 눌러 주세요." }, { status: 400 });

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json({ error: "출석 조회 설정이 되어 있지 않습니다. (SUPABASE_SERVICE_ROLE_KEY)" }, { status: 500 });
  }

  const { data, error } = await admin.rpc("get_profiles_for_attendance", { p_tail4: tail4 });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const rows = (data ?? []) as { id: string; name: string }[];
  const names = maskNames(rows.map((r) => r.name));
  const badges = await getMemberBadges(admin, rows.map((r) => r.id)).catch(() => ({} as Awaited<ReturnType<typeof getMemberBadges>>));
  return NextResponse.json(rows.map((r, i) => ({ id: r.id, name: names[i], climberType: badges[r.id]?.climberType ?? null, look: badges[r.id]?.look ?? {} })));
}
